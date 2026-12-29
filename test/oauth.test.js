import { test } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import path from "node:path";
import { tempProject } from "./helpers.js";

process.env.OAUTH_FILE = path.join(tempProject(), "oauth.json");
process.env.TOTP_KEY = "k";
const o = await import("../src/web/oauth.js");
const { hotp } = await import("../src/web/totp.js");

const CB = "https://claude.ai/api/mcp/auth_callback";
const pkce = () => { const v = crypto.randomBytes(32).toString("base64url"); return { v, c: crypto.createHash("sha256").update(v).digest("base64url") }; };

test("only Claude and local redirect URLs can register", () => {
  assert.ok(o.redirectAllowed(CB));
  assert.ok(o.redirectAllowed("http://localhost:33418/callback"));
  assert.ok(!o.redirectAllowed("https://evil.example/cb"));
  assert.throws(() => o.registerClient({ redirect_uris: ["https://evil.example/cb"] }), /not allowed/);
});

test("a blocked AI shows up on the 設定 page and can be allowed with one click", () => {
  const GEM = "https://some-ai.example/oauth/callback";
  assert.throws(() => o.registerClient({ client_name: "Some AI", redirect_uris: [GEM + "?x=1"] }), /齒輪 → 帳號與登入/);
  const r = o.listRedirects();
  assert.equal(r.blocked[0].uri, GEM, "query is dropped; the callback page is what gets allowed");
  assert.equal(r.blocked[0].name, "Some AI");
  for (let i = 0; i < 15; i++) assert.throws(() => o.registerClient({ redirect_uris: [`https://spam${i}.example/cb`] }));
  assert.ok(o.listRedirects().blocked.length <= 10, "the blocked list stays short");
  assert.throws(() => o.allowRedirect("http://plain.example/cb"), /https/);
  o.allowRedirect(GEM);
  assert.ok(o.listRedirects().allowed.includes(GEM));
  assert.ok(!o.listRedirects().blocked.some((b) => b.uri === GEM));
  const c = o.registerClient({ client_name: "Some AI", redirect_uris: [GEM + "?x=2"] });
  assert.ok(c.client_id, "allowed now");
  assert.ok(!o.redirectAllowed("https://some-ai.example/other"), "only that page, not the whole site");
  o.disallowRedirect(GEM);
  assert.ok(!o.redirectAllowed(GEM));
});

test("client_id as a URL (metadata document): fetched, then the owner allows it once", async () => {
  const ID = "https://ai.example/oauth/client.json", CBK = "https://ai.example/oauth/callback";
  const doc = { client_id: ID, client_name: "Example AI", redirect_uris: [CBK] };
  const fetcher = async (url) => new Response(JSON.stringify(url === ID ? doc : {}), { status: 200 });
  const q = { client_id: ID, redirect_uri: CBK, response_type: "code", code_challenge: "x".repeat(43), code_challenge_method: "S256", state: "s" };
  assert.ok(o.authServerMetadata("https://h").client_id_metadata_document_supported);
  await o.prepareClient(q, Date.now(), fetcher);
  assert.throws(() => o.checkAuthorize(q), /第一次連線，要先允許/);
  assert.ok(o.listRedirects().blocked.some((b) => b.uri === CBK && b.name === "Example AI"), "shows up in 設定 with its name");
  o.allowRedirect(CBK);
  assert.equal(o.checkAuthorize(q).client_name, "Example AI");
  await assert.rejects(o.prepareClient({ ...q, client_id: "https://ai.example/other.json" }, Date.now(), fetcher), /格式不對/);
  await assert.rejects(o.prepareClient({ ...q, client_id: "https://127.0.0.1/c.json" }, Date.now(), fetcher), /內部網址/);
  await o.prepareClient({ client_id: "abc123", redirect_uri: "https://x.example/cb" });
  assert.throws(() => o.checkAuthorize({ client_id: "abc123", redirect_uri: "https://x.example/cb" }), /不認得/);
  assert.equal(o.listRedirects().unknown[0].client_id, "abc123");
  o.disallowRedirect(CBK);
});

test("full sign-in: PKCE, refresh rotation, revoke (2FA no longer asked)", () => {
  let now = Date.parse("2026-11-16T08:00:00Z");
  const setup = o.twofaSetup();
  const code = (t) => hotp(setup.secret, Math.floor(t / 30_000));
  assert.throws(() => o.twofaConfirm("000000", now), /不對/);
  o.twofaConfirm(code(now), now);
  assert.equal(o.twofaStatus().enabled, true);

  const client = o.registerClient({ redirect_uris: [CB], client_name: "Claude" });
  const { v, c } = pkce();
  const q = { client_id: client.client_id, redirect_uri: CB, response_type: "code", code_challenge: c, code_challenge_method: "S256", state: "xyz" };
  assert.match(o.signInPage(o.checkAuthorize(q)), /允許「Claude」/);
  assert.throws(() => o.checkAuthorize({ ...q, code_challenge_method: "plain" }), /PKCE/);

  const creds = { user: "me", pass: "pw", ip: "1.2.3.4" };
  now += 30_000;
  assert.throws(() => o.approve({ ...q, username: "me", password: "bad", code: code(now) }, { ...creds, now }), /不對/);
  now += 30_000;
  const back = new URL(o.approve({ ...q, username: "me", password: "pw", code: code(now) }, { ...creds, now }));
  assert.equal(back.origin + back.pathname, CB);
  assert.equal(back.searchParams.get("state"), "xyz");

  const auth = back.searchParams.get("code");
  assert.throws(() => o.token({ grant_type: "authorization_code", code: auth, client_id: client.client_id, redirect_uri: CB, code_verifier: "wrong" }, now), /PKCE|invalid/);
  const { v: v2, c: c2 } = pkce();
  now += 30_000;
  const back2 = new URL(o.approve({ ...q, code_challenge: c2, username: "me", password: "pw", code: code(now) }, { ...creds, ip: "9.9.9.9", now }));
  const t = o.token({ grant_type: "authorization_code", code: back2.searchParams.get("code"), client_id: client.client_id, redirect_uri: CB, code_verifier: v2 }, now);
  assert.equal(t.token_type, "Bearer");
  assert.ok(o.accessAllowed(t.access_token, now));
  assert.ok(!o.accessAllowed(t.access_token, now + o.ACCESS_TTL + 1));
  assert.ok(!o.accessAllowed("nope", now));

  const t2 = o.token({ grant_type: "refresh_token", refresh_token: t.refresh_token }, now + 1000);
  assert.ok(o.accessAllowed(t2.access_token, now + 1000));
  assert.ok(!o.accessAllowed(t.access_token, now + 1000), "old access token dies on refresh");
  const day = 24 * 3600_000;
  assert.ok(o.token({ grant_type: "refresh_token", refresh_token: t2.refresh_token }, now + 80 * day).access_token, "refresh tokens slide for 90 days");

  assert.equal(o.listGrants().length, 1);
  o.removeGrant(o.listGrants()[0].id);
  assert.ok(!o.accessAllowed(t2.access_token, now + 3000));
  assert.throws(() => o.token({ grant_type: "refresh_token", refresh_token: t.refresh_token }, now + 80 * day + 120_000), /invalid/, "refresh tokens rotate");
  void v;
});

test("five wrong sign-ins lock that address", () => {
  const now = Date.parse("2026-11-16T09:00:00Z");
  const client = o.registerClient({ redirect_uris: [CB] });
  const q = { client_id: client.client_id, redirect_uri: CB, response_type: "code", code_challenge: pkce().c, code_challenge_method: "S256" };
  for (let i = 0; i < 5; i++) assert.throws(() => o.approve({ ...q, username: "x", password: "y", code: "123456" }, { user: "me", pass: "pw", ip: "7.7.7.7", now }));
  assert.throws(() => o.approve({ ...q, username: "me", password: "pw", code: "123456" }, { user: "me", pass: "pw", ip: "7.7.7.7", now }), /15 分鐘/);
});

test("Gemini-style registration: string or form redirect_uris, extra blocked URLs, and a safe diagnostic log", () => {
  const GEMINI = "https://oauth-redirect.googleusercontent.com/r/user_bound_custom-mcp-ab6367fb73b1654c738d99c7";
  process.env.OAUTH_EXTRA_REDIRECTS = "https://oauth-redirect.googleusercontent.com/r/";
  try {
    assert.ok(o.registerClient({ redirect_uris: GEMINI, client_name: "Gemini" }).client_id, "a single string works");
    assert.deepEqual(o.registerClient({ redirect_uri: GEMINI }).redirect_uris, [GEMINI], "singular redirect_uri works");
    const both = o.registerClient({ client_name: "Gemini", redirect_uris: [GEMINI, "https://gemini.example/other/cb"], scope: "openid mcp", software_statement: "eyJ.x.y" });
    assert.deepEqual(both.redirect_uris, [GEMINI], "the disallowed extra URL is dropped instead of failing the whole registration");
    const blocked = o.listRedirects().blocked.find((b) => b.uri === "https://gemini.example/other/cb");
    assert.match(blocked.reason, /略過/);
    assert.throws(() => o.registerClient({ client_name: "Gemini", grant_types: ["authorization_code"], token_endpoint_auth_method: "client_secret_basic", client_secret: "s3cr3t-value" }), /redirect_uris is required.*grant_types/);
    const last = o.listRedirects().registers[0];
    assert.equal(last.ok, false);
    assert.equal(last.token_endpoint_auth_method, "client_secret_basic");
    assert.deepEqual(last.grant_types, ["authorization_code"]);
    assert.ok(!JSON.stringify(o.listRedirects()).includes("s3cr3t-value"), "no secret is logged");
    assert.throws(() => o.registerClient({ client_name: "X", redirect_uris: ["https://nope.example/cb?a=1"] }), /not allowed/);
    const b = o.listRedirects().blocked[0];
    assert.equal(b.full, "https://nope.example/cb?a=1");
    assert.match(b.reason, /允許清單/);
  } finally { delete process.env.OAUTH_EXTRA_REDIRECTS; }
});

test("clients that ask for client_secret_basic / client_secret_post get a secret that is checked at the token endpoint", () => {
  const now = Date.parse("2026-12-01T08:00:00Z");
  assert.deepEqual(o.authServerMetadata("https://x").token_endpoint_auth_methods_supported, ["none", "client_secret_post", "client_secret_basic"]);
  for (const method of ["client_secret_basic", "client_secret_post"]) {
    const c = o.registerClient({ redirect_uris: [CB], token_endpoint_auth_method: method }, now);
    assert.equal(c.token_endpoint_auth_method, method);
    assert.ok(c.client_secret);
    assert.ok(!JSON.stringify(o.listRedirects()).includes(c.client_secret));
    const grant = () => {
      const { v, c: ch } = pkce();
      const code = new URL(o.issueCode({ client_id: c.client_id, redirect_uri: CB, code_challenge: ch, scope: "mcp" }, now)).searchParams.get("code");
      return { grant_type: "authorization_code", code, redirect_uri: CB, code_verifier: v };
    };
    const basic = (id, s) => ({ authorization: "Basic " + Buffer.from(`${encodeURIComponent(id)}:${encodeURIComponent(s)}`).toString("base64") });
    assert.throws(() => o.token({ ...grant(), client_id: c.client_id }, now), /client authentication failed/);
    assert.throws(() => o.token(grant(), now, basic(c.client_id, "wrong")), /client authentication failed/);
    const t = method === "client_secret_basic"
      ? o.token(grant(), now, basic(c.client_id, c.client_secret))
      : o.token({ ...grant(), client_id: c.client_id, client_secret: c.client_secret }, now);
    assert.ok(o.accessAllowed(t.access_token, now));
    assert.throws(() => o.token({ grant_type: "refresh_token", refresh_token: t.refresh_token }, now), /client authentication failed/);
    assert.ok(o.token({ grant_type: "refresh_token", refresh_token: t.refresh_token }, now, basic(c.client_id, c.client_secret)).access_token);
  }
  assert.equal(o.registerClient({ redirect_uris: [CB], token_endpoint_auth_method: "private_key_jwt" }).token_endpoint_auth_method, "none");
});

test("loopback redirect: any port matches the registered URI, everything else must be exact (RFC 8252)", async () => {
  const { redirectRegistered } = await import("../src/web/oauth.js");
  const reg = ["http://127.0.0.1/callback", "http://localhost/callback", "https://ai.example/cb"];
  for (const ok of ["http://127.0.0.1:56027/callback", "http://localhost:1234/callback", "http://127.0.0.1/callback", "https://ai.example/cb"]) assert.equal(redirectRegistered(ok, reg), true, ok);
  for (const bad of [
    "http://127.0.0.1:56027/other", "http://127.0.0.1:56027/callback?x=1", "http://127.0.0.1:56027/callback#x",
    "https://127.0.0.1:56027/callback", "http://127.0.0.1.evil.example/callback", "http://127.0.0.1:80@evil.example/callback",
    "http://user@127.0.0.1:56027/callback", "http://[::1]:56027/callback", "https://ai.example:8443/cb", "http://ai.example/cb", "nope",
  ]) assert.equal(redirectRegistered(bad, reg), false, bad);
});
