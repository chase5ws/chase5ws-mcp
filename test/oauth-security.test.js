import { test } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { tempProject } from "./helpers.js";

const dir = tempProject();
process.env.EASY_MCP_HOME = path.join(dir, ".easy-mcp");
process.env.OAUTH_FILE = path.join(dir, "oauth.json");
process.env.TOTP_KEY = "k";
const o = await import("../src/web/oauth.js");
const { hotp } = await import("../src/web/totp.js");
const { clientIp } = await import("../src/web/clientip.js");
const s = await import("../src/web/session.js");
const { mcpAllowed } = await import("../src/mcp-http.js");

const CB = "https://claude.ai/api/mcp/auth_callback";
const DAY = 86_400_000;
const pkce = () => { const v = crypto.randomBytes(32).toString("base64url"); return { v, c: crypto.createHash("sha256").update(v).digest("base64url") }; };
const reset = () => { for (const f of fs.readdirSync(dir)) if (f.startsWith("oauth.json")) fs.rmSync(path.join(dir, f), { force: true }); };

function signIn(now) {
  const client = o.registerClient({ redirect_uris: [CB], client_name: "Claude" });
  const { v, c } = pkce();
  const q = { client_id: client.client_id, redirect_uri: CB, response_type: "code", code_challenge: c, code_challenge_method: "S256" };
  const back = new URL(o.approve({ ...q, username: "me", password: "pw" }, { user: "me", pass: "pw", ip: "5.5.5.5", now }));
  return o.token({ grant_type: "authorization_code", code: back.searchParams.get("code"), client_id: client.client_id, redirect_uri: CB, code_verifier: v }, now);
}

const fakeReq = (headers = {}, remoteAddress = "10.0.0.9") => ({ headers, socket: { remoteAddress } });

test("clientIp: forged leftmost X-Forwarded-For is ignored; cf-connecting-ip only with TRUST_CF=1", () => {
  assert.equal(clientIp(fakeReq({ "x-forwarded-for": "6.6.6.6, 1.2.3.4" }), {}), "1.2.3.4");
  assert.equal(clientIp(fakeReq({ "x-forwarded-for": "1.2.3.4" }), {}), "1.2.3.4");
  assert.equal(clientIp(fakeReq({}), {}), "10.0.0.9");
  assert.equal(clientIp(fakeReq({ "cf-connecting-ip": "8.8.8.8", "x-forwarded-for": "1.2.3.4" }), {}), "1.2.3.4", "cf header ignored by default");
  assert.equal(clientIp(fakeReq({ "cf-connecting-ip": "8.8.8.8", "x-forwarded-for": "1.2.3.4" }), { TRUST_CF: "1" }), "8.8.8.8");
  assert.equal(clientIp(fakeReq({ "x-forwarded-for": "1.2.3.4" }), { TRUST_CF: "1" }), "1.2.3.4", "falls back when the cf header is missing");
});

test("/login and /oauth/authorize share one failure counter, and it stays bounded", () => {
  const now = Date.parse("2026-12-01T00:00:00Z");
  for (let i = 0; i < 5; i++) s.noteFail("3.3.3.3", now);
  assert.ok(o.tooManyFailures("3.3.3.3", now + 1000), "failures from /login lock /oauth/authorize");
  assert.ok(!o.tooManyFailures("3.3.3.3", now + 16 * 60_000), "lock expires");
  for (let i = 0; i < 20_000; i++) s.noteFail(`9.${i >> 8}.${i & 255}.1`, now);
  assert.ok(s.trackedFails() <= 10_000, "map has a cap");
  for (let i = 0; i < 100; i++) s.noteFail(`8.8.${i}.1`, now + 60 * 60_000);
  assert.ok(s.trackedFails() <= 200, "expired entries are purged");
});

test("MCP_TOKEN compare: constant-time helper never throws on length mismatch", () => {
  const req = (h = {}) => ({ headers: h });
  assert.equal(mcpAllowed(req(), "secret-token", { token: "secret-token" }), true);
  assert.equal(mcpAllowed(req(), "short", { token: "secret-token" }), false);
  assert.equal(mcpAllowed(req(), "x".repeat(5000), { token: "secret-token" }), false);
  assert.equal(mcpAllowed(req({ authorization: "Bearer secret-token" }), "", { token: "secret-token" }), true);
  assert.equal(mcpAllowed(req({ authorization: "Bearer nope" }), "", { token: "secret-token" }), false);
  assert.equal(mcpAllowed(req(), "", { token: "secret-token" }), false);
});

test("corrupt oauth.json: quarantined, sign-in refused, never treated as 2FA off, never overwritten", () => {
  reset();
  const setup = o.twofaSetup();
  o.twofaConfirm(hotp(setup.secret, Math.floor(Date.now() / 30_000)));
  assert.equal(o.loginTwofaOn(), true);
  const file = process.env.OAUTH_FILE;
  fs.writeFileSync(file, '{"twofa": {"confirmed": tru');
  assert.equal(o.loginTwofaOn(), true, "unreadable file must not look like 2FA off");
  const kept = fs.readdirSync(dir).filter((f) => f.startsWith("oauth.json.corrupt-"));
  assert.equal(kept.length, 1, "bad file kept under a .corrupt- name");
  assert.equal(fs.readFileSync(path.join(dir, kept[0]), "utf8"), '{"twofa": {"confirmed": tru');
  assert.throws(() => o.twofaCheck("123456"), /oauth\.json/);
  assert.throws(() => o.twofaSetup(), /oauth\.json/, "a save path cannot overwrite it");
  assert.ok(!fs.existsSync(file), "no fresh empty file was written");
  assert.equal(o.loginTwofaOn(), true, "still blocked on the next call after the rename");
  assert.equal(o.accessAllowed("anything"), false);
  assert.equal(o.twofaStatus().broken?.length > 0, true);
});

test("oauth.json missing: first install works; after it was ever saved, missing refuses", () => {
  reset();
  assert.equal(o.loginTwofaOn(), false, "fresh install: no 2FA, sign-in works");
  assert.doesNotThrow(() => o.twofaCheck("000000"));
  o.registerClient({ redirect_uris: [CB] });
  assert.ok(fs.existsSync(process.env.OAUTH_FILE));
  fs.rmSync(process.env.OAUTH_FILE);
  assert.equal(o.loginTwofaOn(), true, "file vanished after use: refuse");
  assert.throws(() => o.twofaCheck("000000"), /oauth\.json/);
  reset();
});

test("refresh token: grace replay ok, later reuse revokes the grant, login never expires", () => {
  reset();
  const now = Date.parse("2026-12-01T00:00:00Z");
  const t = signIn(now);
  const r1 = o.token({ grant_type: "refresh_token", refresh_token: t.refresh_token }, now + 1000);
  assert.ok(o.accessAllowed(r1.access_token, now + 1000));
  const retry = o.token({ grant_type: "refresh_token", refresh_token: t.refresh_token }, now + 30_000);
  assert.ok(retry.refresh_token && retry.refresh_token !== r1.refresh_token, "network retry within 60s still works");
  assert.ok(o.accessAllowed(retry.access_token, now + 30_000));
  assert.equal(o.listGrants().length, 1);
  assert.throws(() => o.token({ grant_type: "refresh_token", refresh_token: t.refresh_token }, now + 5 * 60_000), /invalid/);
  assert.equal(o.listGrants().length, 0, "old token reused after the grace window revokes the grant");
  assert.ok(!o.accessAllowed(retry.access_token, now + 5 * 60_000));
  assert.throws(() => o.token({ grant_type: "refresh_token", refresh_token: retry.refresh_token }, now + 6 * 60_000), /invalid/);

  const u = signIn(now);
  let cur = u, at = now;
  for (let i = 0; i < 4; i++) { at += 60 * DAY; cur = o.token({ grant_type: "refresh_token", refresh_token: cur.refresh_token }, at); }
  assert.ok(o.accessAllowed(cur.access_token, at));
  assert.ok(o.token({ grant_type: "refresh_token", refresh_token: cur.refresh_token }, at + 400 * DAY).access_token, "refresh token has no expiry");
});

test("refresh grace: two programs reusing one old token both stay signed in; reuse after 60s revokes all", () => {
  reset();
  const now = Date.parse("2026-12-01T00:00:00Z");
  const t = signIn(now);
  const a = o.token({ grant_type: "refresh_token", refresh_token: t.refresh_token }, now + 1000);
  const b = o.token({ grant_type: "refresh_token", refresh_token: t.refresh_token }, now + 1001);
  assert.notEqual(a.refresh_token, b.refresh_token);
  const a2 = o.token({ grant_type: "refresh_token", refresh_token: a.refresh_token }, now + 2000);
  const b2 = o.token({ grant_type: "refresh_token", refresh_token: b.refresh_token }, now + 2001);
  assert.ok(a2.refresh_token && b2.refresh_token);
  assert.equal(o.listGrants().length, 1);
  assert.throws(() => o.token({ grant_type: "refresh_token", refresh_token: t.refresh_token }, now + 62_000), /invalid/);
  assert.equal(o.listGrants().length, 0);
  assert.throws(() => o.token({ grant_type: "refresh_token", refresh_token: a2.refresh_token }, now + 62_000), /invalid/);
  assert.throws(() => o.token({ grant_type: "refresh_token", refresh_token: b2.refresh_token }, now + 62_000), /invalid/);
});

test("refresh grace reuse keeps both programs' access and refresh tokens valid", () => {
  reset();
  const now = Date.parse("2026-12-01T00:00:00Z");
  const t = signIn(now);
  const a = o.token({ grant_type: "refresh_token", refresh_token: t.refresh_token }, now + 1000);
  const b = o.token({ grant_type: "refresh_token", refresh_token: t.refresh_token }, now + 1001);
  assert.ok(o.accessAllowed(a.access_token, now + 1002), "A access survives B's reuse");
  assert.ok(o.accessAllowed(b.access_token, now + 1002));
  assert.ok(!o.accessAllowed(t.access_token, now + 1002), "earlier access is still removed");
  assert.ok(o.token({ grant_type: "refresh_token", refresh_token: a.refresh_token }, now + 2000).access_token);
  assert.ok(o.token({ grant_type: "refresh_token", refresh_token: b.refresh_token }, now + 2001).access_token);
});

test("refresh_used records are capped per grant and expire after 7 days", () => {
  reset();
  const now = Date.parse("2026-12-01T00:00:00Z");
  let cur = signIn(now), at = now;
  for (let i = 0; i < 500; i++) { at += 1000; cur = o.token({ grant_type: "refresh_token", refresh_token: cur.refresh_token }, at); }
  const db = JSON.parse(fs.readFileSync(process.env.OAUTH_FILE, "utf8"));
  const used = Object.values(db.tokens).filter((v) => v.type === "refresh_used");
  assert.ok(used.length <= 50, `kept ${used.length}`);
  assert.ok(used.every((v) => v.exp <= v.used + 7 * DAY));
  assert.ok(o.token({ grant_type: "refresh_token", refresh_token: cur.refresh_token }, at + 1000).access_token);
});

test("refresh tokens with exp null stay null", () => {
  reset();
  const now = Date.parse("2026-12-01T00:00:00Z");
  const t = signIn(now);
  const db = JSON.parse(fs.readFileSync(process.env.OAUTH_FILE, "utf8"));
  for (const v of Object.values(db.tokens)) if (v.type === "refresh") v.exp = null;
  fs.writeFileSync(process.env.OAUTH_FILE, JSON.stringify(db));
  const later = now + 200 * DAY;
  const r = o.token({ grant_type: "refresh_token", refresh_token: t.refresh_token }, later);
  assert.ok(r.access_token, "an existing device is not logged out by the upgrade");
  const after = JSON.parse(fs.readFileSync(process.env.OAUTH_FILE, "utf8"));
  assert.ok(Object.values(after.tokens).filter((v) => v.type === "refresh").every((v) => v.exp == null));
});

test("session cookie dies when the password changes, even with SESSION_SECRET set", () => {
  const now = Date.now();
  const saved = process.env.SESSION_SECRET;
  try {
    for (const secret of [undefined, "fixed-secret"]) {
      if (secret) process.env.SESSION_SECRET = secret; else delete process.env.SESSION_SECRET;
      const c = s.makeSession("me", "old-pass", now);
      assert.ok(s.checkSession(c, "me", "old-pass", now));
      assert.ok(!s.checkSession(c, "me", "new-pass", now), `password changed (SESSION_SECRET ${secret ? "set" : "unset"})`);
      assert.ok(!s.checkSession(c, "me", "old-pass\0totp:2026-12-01", now), "2FA epoch change kills it");
    }
  } finally { if (saved === undefined) delete process.env.SESSION_SECRET; else process.env.SESSION_SECRET = saved; }
});

test("loadCached: file replaced between load and second stat does not cache stale token under new stamp", () => {
  reset();
  const now = Date.parse("2026-12-01T00:00:00Z");
  const t = signIn(now);
  const file = process.env.OAUTH_FILE;
  const origRead = fs.readFileSync;
  let swapped = false;
  fs.readFileSync = function (p, ...args) {
    const out = origRead.call(fs, p, ...args);
    if (!swapped && p === file) {
      swapped = true;
      const revoked = JSON.parse(out);
      revoked.tokens = {};
      revoked.grants = {};
      const tmp = `${file}.swap`;
      fs.writeFileSync(tmp, JSON.stringify(revoked, null, 2));
      fs.renameSync(tmp, file);
    }
    return out;
  };
  try {
    assert.equal(o.accessAllowed(t.access_token, now + 1000), true);
  } finally {
    fs.readFileSync = origRead;
  }
  assert.equal(swapped, true);
  assert.equal(o.accessAllowed(t.access_token, now + 1000), false);
});

test("oauth.json corrupt recovery: backup restore and full reset both allow sign-in; web error leaks no path", () => {
  reset();
  const now = Date.parse("2026-12-01T00:00:00Z");
  const file = process.env.OAUTH_FILE;
  const setup = o.twofaSetup();
  const code = () => hotp(setup.secret, Math.floor(now / 30_000));
  o.twofaConfirm(code(), now);
  const client = o.registerClient({ redirect_uris: [CB], client_name: "Claude" });
  const backup = fs.readFileSync(file, "utf8");

  const logs = [];
  const origErr = console.error;
  console.error = (...a) => logs.push(a.join(" "));
  try {
    fs.writeFileSync(file, "{broken");
    let err1;
    try { o.twofaCheck("000000", now); } catch (e) { err1 = e; }
    assert.equal(err1?.status, 503);
    assert.ok(!err1.message.includes(dir) && !err1.message.includes("/"), `web error must not leak path: ${err1.message}`);
    assert.ok(logs.some((l) => /備份/.test(l) && /\.corrupt-\*/.test(l) && /\.seen/.test(l) && /2FA/.test(l) && /Passkey/.test(l) && /重設/.test(l)));

    fs.writeFileSync(file, backup);
    for (const f of fs.readdirSync(dir)) if (f.startsWith("oauth.json.corrupt-")) fs.rmSync(path.join(dir, f));
    const t1 = now + 30_000;
    const { v, c } = pkce();
    const q = { client_id: client.client_id, redirect_uri: CB, response_type: "code", code_challenge: c, code_challenge_method: "S256" };
    const back1 = new URL(o.approve({ ...q, username: "me", password: "pw", code: hotp(setup.secret, Math.floor(t1 / 30_000)) }, { user: "me", pass: "pw", ip: "7.7.7.7", now: t1 }));
    const tok1 = o.token({ grant_type: "authorization_code", code: back1.searchParams.get("code"), client_id: client.client_id, redirect_uri: CB, code_verifier: v }, t1);
    assert.equal(o.accessAllowed(tok1.access_token, t1 + 1000), true);

    logs.length = 0;
    fs.writeFileSync(file, "{broken-again");
    assert.throws(() => o.twofaCheck("000000", now), (e) => e.status === 503 && !e.message.includes(dir) && !e.message.includes("/"));
    for (const f of fs.readdirSync(dir)) if (f.startsWith("oauth.json.corrupt-")) fs.rmSync(path.join(dir, f));
    let err2;
    try { o.twofaCheck("000000", now); } catch (e) { err2 = e; }
    assert.equal(err2?.status, 503);
    assert.ok(!err2.message.includes(dir) && !err2.message.includes("/"));
    assert.ok(logs.some((l) => /\.seen/.test(l) && /備份/.test(l)));

    fs.rmSync(`${file}.seen`);
    assert.equal(o.loginTwofaOn(), false);
    const tok2 = signIn(now + 60_000);
    assert.equal(o.accessAllowed(tok2.access_token, now + 61_000), true);
    const setup2 = o.twofaSetup();
    o.twofaConfirm(hotp(setup2.secret, Math.floor((now + 60_000) / 30_000)), now + 60_000);
    assert.equal(o.loginTwofaOn(), true);
  } finally {
    console.error = origErr;
  }
});
