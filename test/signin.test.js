import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

process.env.EASY_MCP_HOME = fs.mkdtempSync(path.join(os.tmpdir(), "easy-signin-"));
process.env.EASY_MCP_OUTPUT_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "easy-signin-out-"));
process.env.EASY_MCP_PROFILE_DATA = "off";
process.env.LEGACY_DISCORD_LOGIN = "1";
process.env.DISCORD_CLIENT_ID = "cid";
process.env.DISCORD_CLIENT_SECRET = "csecret";
process.env.DISCORD_USER_ID = "42";
process.env.AUTH_RATE_LIMIT = "1000";
const { createWebServer, webCredentials } = await import("../src/web/server.js");
const { cbor } = await import("../src/web/passkey.js");

function enc(v) {
  const head = (major, n) => n < 24 ? Buffer.from([(major << 5) | n]) : n < 256 ? Buffer.from([(major << 5) | 24, n]) : Buffer.from([(major << 5) | 25, n >> 8, n & 255]);
  if (Buffer.isBuffer(v)) return Buffer.concat([head(2, v.length), v]);
  if (typeof v === "string") { const b = Buffer.from(v); return Buffer.concat([head(3, b.length), b]); }
  if (typeof v === "number") return v >= 0 ? head(0, v) : head(1, -1 - v);
  if (v instanceof Map) return Buffer.concat([head(5, v.size), ...[...v].flatMap(([k, x]) => [enc(k), enc(x)])]);
  throw new Error("enc");
}

function authenticator(rpId, origin) {
  const { privateKey, publicKey } = crypto.generateKeyPairSync("ec", { namedCurve: "P-256" });
  const jwk = publicKey.export({ format: "jwk" });
  const credId = crypto.randomBytes(16);
  let count = 0;
  const rpHash = crypto.createHash("sha256").update(rpId).digest();
  const client = (type, challenge) => Buffer.from(JSON.stringify({ type, challenge, origin }));
  const counter = () => { const b = Buffer.alloc(4); b.writeUInt32BE(++count); return b; };
  return {
    create(o) {
      const cose = enc(new Map([[1, 2], [3, -7], [-1, 1], [-2, Buffer.from(jwk.x, "base64url")], [-3, Buffer.from(jwk.y, "base64url")]]));
      const len = Buffer.from([0, credId.length]);
      const authData = Buffer.concat([rpHash, Buffer.from([0x45]), counter(), Buffer.alloc(16), len, credId, cose]);
      return { id: credId.toString("base64url"), clientDataJSON: client("webauthn.create", o.challenge).toString("base64url"), attestationObject: enc(new Map([["fmt", "none"], ["attStmt", new Map()], ["authData", authData]])).toString("base64url") };
    },
    get(o, { flags = 0x05 } = {}) {
      const authData = Buffer.concat([rpHash, Buffer.from([flags]), counter()]);
      const cd = client("webauthn.get", o.challenge);
      const sig = crypto.sign("sha256", Buffer.concat([authData, crypto.createHash("sha256").update(cd).digest()]), privateKey);
      return { id: credId.toString("base64url"), clientDataJSON: cd.toString("base64url"), authenticatorData: authData.toString("base64url"), signature: sig.toString("base64url") };
    },
  };
}

let web, base, realFetch, discordId = "42";
before(async () => {
  realFetch = globalThis.fetch;
  globalThis.fetch = (url, opts) => {
    const u = String(url);
    if (u === "https://discord.com/api/oauth2/token") return Promise.resolve(new Response(JSON.stringify(new URLSearchParams(opts.body).get("code") === "good" ? { access_token: "at" } : {})));
    if (u === "https://discord.com/api/users/@me") return Promise.resolve(new Response(JSON.stringify({ id: discordId, username: "chase" })));
    return realFetch(url, opts);
  };
  web = createWebServer({ user: "me", pass: "secret" });
  base = await new Promise((r) => web.listen(0, "127.0.0.1", () => r(`http://127.0.0.1:${web.address().port}`)));
});
after(() => { globalThis.fetch = realFetch; web.close(); });

const cookieOf = (r, name) => (r.headers.getSetCookie().find((c) => c.startsWith(name + "=")) || "").split(";")[0];
const post = (p, cookie, body) => realFetch(base + p, { method: "POST", headers: { cookie, "content-type": "application/json", "x-requested-with": "easy-web" }, body: JSON.stringify(body || {}) });

async function discord(code = "good") {
  const start = await realFetch(base + "/auth/discord?next=/x", { redirect: "manual" });
  assert.equal(start.status, 302);
  const to = new URL(start.headers.get("location"));
  assert.equal(to.host, "discord.com");
  assert.equal(to.searchParams.get("redirect_uri"), base + "/auth/discord/callback");
  const flow = cookieOf(start, "easy_flow");
  const cb = await realFetch(`${base}/auth/discord/callback?code=${code}&state=${to.searchParams.get("state")}`, { redirect: "manual", headers: { cookie: flow } });
  return { flow, cb };
}

test("cbor reads maps, bytes, text and negative ints", () => {
  const [m] = cbor(enc(new Map([["a", Buffer.from([1, 2])], [-3, "x"], [7, 300]])));
  assert.deepEqual([...m.keys()], ["a", -3, 7]);
  assert.equal(m.get(7), 300);
});

test("Discord + passkey: no password form, Basic login is off, first login creates the passkey", async () => {
  const page = await realFetch(base + "/");
  assert.equal(page.status, 401);
  const html = await page.text();
  assert.match(html, /用 Discord 登入/);
  assert.doesNotMatch(html, /type="password"/);
  assert.equal((await realFetch(base + "/api/status", { headers: { authorization: "Basic " + Buffer.from("me:secret").toString("base64") } })).status, 401);
  assert.equal((await realFetch(base + "/login", { method: "POST", body: "username=me&password=secret" })).status, 403);

  const { flow, cb } = await discord();
  assert.equal(cb.headers.get("location"), "/auth/passkey");
  assert.match(await (await realFetch(base + "/auth/passkey", { headers: { cookie: flow } })).text(), /建立 Passkey/);
  const key = authenticator("127.0.0.1", base);
  const opt = await (await post("/auth/passkey/options", flow)).json();
  assert.equal(opt.mode, "register");
  const done = await post("/auth/passkey/verify", flow, key.create(opt.options));
  assert.equal(done.status, 200, await done.clone().text());
  assert.equal((await done.json()).next, "/x");
  const session = cookieOf(done, "easy_session");
  assert.equal((await realFetch(base + "/api/status", { headers: { cookie: session } })).status, 200);

  const again = await discord();
  const opt2 = await (await post("/auth/passkey/options", again.flow)).json();
  assert.equal(opt2.mode, "login");
  const noUv = await post("/auth/passkey/verify", again.flow, key.get(opt2.options, { flags: 0x01 }));
  assert.equal(noUv.status, 400);
  const opt3 = await (await post("/auth/passkey/options", again.flow)).json();
  const ok = await post("/auth/passkey/verify", again.flow, key.get(opt3.options));
  assert.equal(ok.status, 200);

  const replay = await post("/auth/passkey/verify", again.flow, key.get(opt3.options));
  assert.equal(replay.status, 401, "the flow is gone after success");

  const other = await discord();
  const stranger = authenticator("127.0.0.1", base);
  const opt4 = await (await post("/auth/passkey/options", other.flow)).json();
  assert.equal((await post("/auth/passkey/verify", other.flow, stranger.get(opt4.options))).status, 401);
});

test("someone else's Discord account or a bad code cannot get to the passkey step", async () => {
  discordId = "999";
  const { flow, cb } = await discord();
  assert.equal(cb.status, 403);
  assert.match(await cb.text(), /不能登入/);
  assert.equal((await post("/auth/passkey/options", flow)).status, 401);
  discordId = "42";
  assert.equal((await discord("bad")).cb.status, 502);
});

test("with Discord on, WEB_USER / WEB_PASSWORD are not needed: the signing secret is made once and kept", async () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "easy-secret-"));
  const a = webCredentials({ EASY_MCP_HOME: home });
  assert.equal(a.user, "discord");
  assert.ok(a.pass.length >= 32);
  assert.deepEqual(webCredentials({ EASY_MCP_HOME: home }), a);
  assert.equal(fs.statSync(path.join(home, "web-secret")).mode & 0o777, 0o600);
  assert.deepEqual(webCredentials({ EASY_MCP_HOME: home, WEB_USER: "u", WEB_PASSWORD: "p" }), { user: "u", pass: "p" });
  const s = createWebServer(a);
  const url = await new Promise((r) => s.listen(0, "127.0.0.1", () => r(`http://127.0.0.1:${s.address().port}`)));
  try {
    const r = await realFetch(url + "/api/info", { headers: { "x-requested-with": "easy-web" } });
    assert.equal(r.status, 401);
    const login = await realFetch(url + "/login", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: `username=discord&password=${encodeURIComponent(a.pass)}` });
    assert.equal(login.status, 403);
  } finally { s.close(); }
});

test("with the authenticator 2FA set up, Discord login asks for the 6-digit code instead of a passkey", async () => {
  const oauth = await import("../src/web/oauth.js");
  const { hotp } = await import("../src/web/totp.js");
  const { secret } = oauth.twofaSetup();
  const step = Math.floor(Date.now() / 30_000);
  oauth.twofaConfirm(hotp(secret, step - 1));
  assert.equal(oauth.twofaUsable(), true);
  try {
    const { flow, cb } = await discord();
    assert.equal(cb.headers.get("location"), "/auth/code");
    assert.match(await (await realFetch(base + "/auth/code", { headers: { cookie: flow } })).text(), /2FA 驗證碼/);
    assert.equal((await post("/auth/passkey/options", flow)).status, 403);
    const form = (code) => realFetch(base + "/auth/code", { method: "POST", redirect: "manual", headers: { cookie: flow, "content-type": "application/x-www-form-urlencoded" }, body: `code=${code}` });
    const bad = await form("000000");
    assert.equal(bad.status, 400);
    const ok = await form(hotp(secret, step + 1));
    assert.equal(ok.status, 303);
    assert.equal(ok.headers.get("location"), "/x");
    assert.ok(cookieOf(ok, "easy_session"));
    const { flow: f2 } = await discord();
    for (let i = 0; i < 5; i++) await realFetch(base + "/auth/code", { method: "POST", headers: { cookie: f2, "content-type": "application/x-www-form-urlencoded" }, body: "code=111111" });
    assert.equal((await realFetch(base + "/auth/code", { method: "POST", headers: { cookie: f2, "content-type": "application/x-www-form-urlencoded" }, body: "code=111111" })).status, 429);
  } finally {
    oauth.twofaReset(hotp(secret, step + 2), (step + 2) * 30_000);
  }
});

test("with Turnstile keys set, Discord login needs the robot check first", async () => {
  process.env.TURNSTILE_SITE_KEY = "site"; process.env.TURNSTILE_SECRET_KEY = "secret";
  try {
    const page = await realFetch(base + "/auth/discord?next=/x", { redirect: "manual" });
    assert.equal(page.status, 200);
    const html = await page.text();
    assert.match(html, /cf-turnstile/);
    assert.match(html, /method="post"/);
    const bad = await realFetch(base + "/auth/discord?next=/x", { method: "POST", redirect: "manual", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "" });
    assert.equal(bad.status, 400);
    assert.match(await bad.text(), /人機驗證沒通過/);
  } finally { delete process.env.TURNSTILE_SITE_KEY; delete process.env.TURNSTILE_SECRET_KEY; }
});
