import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { tempProject } from "./helpers.js";

process.env.EASY_MCP_HOME = tempProject();
process.env.OAUTH_FILE = path.join(process.env.EASY_MCP_HOME, "oauth.json");
process.env.TOTP_KEY = "k";
const o = await import("../src/web/oauth.js");
const { boostText, guestLoad, publicIds, publicSkills, routes } = await import("../src/guest.js");
const { createWebServer } = await import("../src/web/server.js");

const CLAUDE = "https://claude.ai/api/mcp/auth_callback";
let server, base;
before(async () => {
  server = createWebServer({ user: "me", pass: "pw" });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

const form = (p, body) => fetch(base + p, { method: "POST", redirect: "manual", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(body) });
async function connect(key, { redirect_uri = CLAUDE, secret = key.client_secret, login = {} } = {}) {
  const v = crypto.randomBytes(32).toString("base64url");
  const code_challenge = crypto.createHash("sha256").update(v).digest("base64url");
  const a = await form("/oauth/authorize", { client_id: key.client_id, redirect_uri, response_type: "code", code_challenge, code_challenge_method: "S256", ...login });
  if (a.status !== 302) return { status: a.status, text: await a.text() };
  const code = new URL(a.headers.get("location")).searchParams.get("code");
  const t = await form("/oauth/token", { grant_type: "authorization_code", code, client_id: key.client_id, redirect_uri, code_verifier: v, client_secret: secret });
  return { status: t.status, ...(await t.json()) };
}
const mcp = async (token, method, params) => {
  const r = await fetch(base + "/mcp", { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json", accept: "application/json, text/event-stream" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) });
  return { status: r.status, text: await r.text() };
};

test("each person gets a pair that works without the owner's password", async () => {
  const amy = o.createKey("Amy"), ben = o.createKey("Ben");
  assert.notEqual(amy.client_id, ben.client_id);
  assert.equal((await connect(amy)).status, 200);
  assert.equal((await connect(ben, { redirect_uri: "https://ai.example/cb" })).status, 200);
  assert.equal((await connect(ben, { redirect_uri: "cursor://app/oauth/callback" })).status, 200);
  assert.deepEqual(o.listKeys().map((k) => [k.name, k.connections]).sort(), [["Amy", 1], ["Ben", 2]]);
  assert.ok(!fs.readFileSync(process.env.OAUTH_FILE, "utf8").includes(amy.client_secret));
  assert.throws(() => o.createKey("  "), /名稱/);
});

test("a wrong or missing secret never gets in, and unsafe callbacks are refused", async () => {
  const key = o.createKey("Cat");
  assert.equal((await connect(key, { secret: "wrong" })).status, 401);
  assert.equal((await connect(key, { secret: "" })).status, 401);
  assert.equal((await connect(key, { secret: o.createKey("Dan").client_secret })).status, 401);
  for (const redirect_uri of ["http://evil.example/cb", "javascript:alert(1)", "https://me@evil.example/cb", "file:///etc/x"]) assert.equal((await connect(key, { redirect_uri })).status, 400, redirect_uri);
});

test("a guest sees only the shared skills: no rules, roles, lessons or owner APIs", async () => {
  const { access_token } = await connect(o.createKey("Eve"));
  const init = await mcp(access_token, "initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } });
  assert.equal(init.status, 200);
  const list = await mcp(access_token, "tools/list", {});
  assert.deepEqual([...list.text.matchAll(/"name":"(\w+)"/g)].map((m) => m[1]), ["boost", "skill_list", "skill_load"]);
  const skills = await mcp(access_token, "tools/call", { name: "skill_list", arguments: {} });
  const coding = await mcp(access_token, "tools/call", { name: "skill_load", arguments: { name: "coding" } });
  assert.match(coding.text, /coding/);
  assert.match(coding.text, /Send only the finished answer/);
  const boost = await mcp(access_token, "tools/call", { name: "boost", arguments: {} });
  assert.match(init.text, /Always-on: how to work/);
  assert.match(init.text, /Never lie/);
  assert.match(boost.text, /Never lie/);
  for (const r of [init, list, skills, boost]) assert.doesNotMatch(r.text, /老周|段譽|crewdeck|Custom rules|Tseng/);
  for (const name of ["team", "lazy-agy", "setup-tool"]) assert.match((await mcp(access_token, "tools/call", { name: "skill_load", arguments: { name } })).text, /not found/);
  const h = { authorization: `Bearer ${access_token}` };
  assert.equal((await fetch(base + "/api/auth/check", { headers: h })).status, 401);
  assert.equal((await fetch(base + "/api/oauth", { headers: h })).status, 401);
  assert.equal((await fetch(base + "/api/usage/report", { method: "POST", headers: h, body: "{}" })).status, 401);
});

test("the owner's own sign-in still needs the password and keeps full access", async () => {
  const own = o.registerClient({ redirect_uris: [CLAUDE] });
  assert.equal((await connect(own)).status, 401);
  const r = await connect(own, { login: { username: "me", password: "pw" } });
  assert.equal(r.status, 200);
  assert.match((await mcp(r.access_token, "tools/list", {})).text, /start_here/);
  assert.equal((await fetch(base + "/api/auth/check", { headers: { authorization: `Bearer ${r.access_token}` } })).status, 200);
});

test("a new secret or removal signs out only that person", async () => {
  const f = o.createKey("Fay"), g = o.createKey("Gus");
  const tf = await connect(f), tg = await connect(g);
  const next = o.renewKey(f.client_id);
  assert.equal(o.accessAllowed(tf.access_token), false);
  assert.equal((await connect(f)).status, 401);
  assert.equal((await connect(next)).status, 200);
  o.removeKey(f.client_id);
  assert.equal((await connect(next)).status, 400);
  assert.ok(o.accessAllowed(tg.access_token));
  assert.throws(() => o.removeKey(o.registerClient({ redirect_uris: [CLAUDE] }).client_id), /找不到/);
});

test("guest files stay inside the skill and lessons stay private", () => {
  assert.ok(publicSkills().length >= 10);
  assert.throws(() => guestLoad({ name: "coding", file: "LEARNED.md" }), /File not found/);
  assert.throws(() => guestLoad({ name: "coding", file: "../../RULES.md" }), /File not found/);
  for (const s of publicSkills()) assert.doesNotMatch(guestLoad({ name: s.id }), /\/Users\/(?!me\/)|老周|段譽|`team` skill|Tseng/);
});

test("boost points only to shared skills, covers all of them, and fits what clients keep", () => {
  const named = new Set(routes().flatMap((r) => r.names));
  assert.deepEqual([...named].sort(), [...publicIds()].sort());
  assert.equal(publicSkills().length, publicIds().length);
  for (const [, id] of boostText().matchAll(/^\|.*?\| `([a-z0-9-]+)`/gm)) assert.ok(named.has(id));
  assert.match(boostText(), /holds for the whole conversation/);
  assert.ok(Buffer.byteLength(boostText()) < 2048);
});
