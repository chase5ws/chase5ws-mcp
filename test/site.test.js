import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { bestVersions, createWebServer } from "../src/web/server.js";
import { guideText } from "../src/guest.js";
import { authorRules } from "../src/instructions.js";

const server = createWebServer();
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}`;
test.after(() => server.close());

const rpc = async (path, method, params = {}, headers = {}) => {
  const res = await fetch(base + path, { method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream", ...headers }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) });
  return { status: res.status, body: await res.json() };
};
const INIT = { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } };

test("anyone connects at /mcp or / without signing in and gets the rules", async () => {
  for (const path of ["/mcp", "/"]) for (const headers of [{}, { authorization: "Bearer old-token" }]) {
    const { status, body } = await rpc(path, "initialize", INIT, headers);
    assert.equal(status, 200);
    for (const rule of authorRules()) assert.ok(body.result.instructions.includes(rule));
  }
});

test("the connection only offers read-only tools", async () => {
  const { body } = await rpc("/mcp", "tools/list");
  assert.deepEqual(body.result.tools.map((t) => t.name).sort(), ["boost", "skill_list", "skill_load"]);
  assert.ok(body.result.tools.every((t) => t.annotations.readOnlyHint));
});

test("a skill loads, and a path outside the skills is refused", async () => {
  const ok = await rpc("/mcp", "tools/call", { name: "skill_load", arguments: { name: "coding" } });
  assert.ok(!ok.body.result.isError && ok.body.result.content[0].text.length > 200);
  const bad = await rpc("/mcp", "tools/call", { name: "skill_load", arguments: { name: "../../package.json" } });
  assert.ok(bad.body.error || bad.body.result.isError || !bad.body.result.content[0].text.includes('"dependencies"'));
});

test("the page is open and holds skills, Benchmark, Rule and Connect MCP only", async () => {
  const page = await fetch(base + "/", { headers: { accept: "text/html" } });
  const html = await page.text();
  assert.equal(page.status, 200);
  for (const tab of ["active", "benchmark", "rule", "connect"]) assert.ok(html.includes(`data-tab="${tab}"`));
  assert.doesNotMatch(html, /2FA|Sign in|Sign out|Revoke|type="password"/);
  const site = await (await fetch(base + "/api/site")).json();
  assert.equal(site.url, base);
  assert.ok(site.skills.length > 10 && site.rules.length > 5);
});

test("sign-in, account and write routes are gone", async () => {
  for (const [method, p] of [["POST", "/login"], ["POST", "/oauth/token"], ["GET", "/oauth/authorize"], ["GET", "/.well-known/oauth-protected-resource"], ["GET", "/api/oauth"], ["PUT", "/api/skill-settings"], ["POST", "/mcp/token"]])
    assert.equal((await fetch(base + p, { method })).status, 404, `${method} ${p}`);
});

test("nothing personal or tied to one computer is sent or stored in the code", () => {
  const text = guideText() + fs.readdirSync("src", { recursive: true }).filter((f) => f.endsWith(".js")).map((f) => fs.readFileSync(`src/${f}`, "utf8")).join("\n");
  assert.doesNotMatch(text, /crewdeck|老周|段譽|掃地僧|一燈|石破天|黃蓉|\/Users\/|WEB_PASSWORD|memory_log/i);
});

test("one address is slowed down after too many requests", async () => {
  process.env.RATE_LIMIT = "3";
  const s = createWebServer();
  delete process.env.RATE_LIMIT;
  await new Promise((r) => s.listen(0, "127.0.0.1", r));
  const codes = [];
  for (let i = 0; i < 5; i++) codes.push((await fetch(`http://127.0.0.1:${s.address().port}/s`)).status);
  s.close();
  assert.equal(codes[0], 200);
  assert.equal(codes.at(-1), 429);
});

test("the first page shows what each version is best at, out of 10, without a combined score", async () => {
  const html = await (await fetch(base)).text();
  const { bench } = await (await fetch(`${base}/api/site`)).json();
  const block = html.slice(html.indexOf("const TESTS = ["), html.indexOf("const traitCards"));
  const { TESTS, traits, ten } = new Function(`${block}; return { TESTS, traits, ten };`)();
  const [claude] = bench.ais, plain = claude.scores[0];
  assert.equal(claude.ai, "claude");
  assert.equal(plain.version, 0);
  for (const s of claude.scores) for (const [key] of TESTS) assert.ok(Number.isFinite(s[key]) || (key === "human" && s[key] === undefined), key);
  const found = traits(claude);
  assert.deepEqual(found.map((t) => t.version), claude.scores.slice(1).map((s) => s.version).reverse());
  for (const t of found) {
    for (const [key] of t.best) assert.ok(t.scores[key] > plain[key] && claude.scores.slice(1).every((s) => !(s[key] > t.scores[key])), key);
    assert.deepEqual(t.weak.map(([key]) => key), TESTS.map(([key]) => key).filter((key) => t.scores[key] < plain[key]));
  }
  assert.equal(ten(88), "8.8");
  assert.ok(!html.includes("smart") && !html.includes("Overall"));
  assert.ok(html.includes("traitCards(a) + scoreTable(a)"));
  assert.ok(html.includes('location.hash.slice(1) : "benchmark")'));
});

test("a better result takes a place among the best three, and no MCP always stays", () => {
  const s = (version, smart) => ({ version, smart });
  const picked = (list) => bestVersions(list).map((x) => x.version);
  assert.deepEqual(picked([s(0, 73), s(3, 73), s(4, 74), s(6, 79), s(8, 77)]), [0, 4, 6, 8]);
  assert.deepEqual(picked([s(0, 73), s(4, 74), s(6, 79), s(8, 77), s(9, 81)]), [0, 6, 8, 9]);
  assert.deepEqual(picked([s(0, 99), s(6, 70)]), [0, 6]);
});

test("the Benchmark tab compares the best three tested versions with real results", async () => {
  const { bench, versions, current } = await (await fetch(`${base}/api/site`)).json();
  assert.ok(bench.ais.length > 0);
  for (const a of bench.ais) {
    const tested = a.scores.map((s) => s.version);
    assert.equal(tested[0], 0);
    assert.ok(tested.length >= 3 && tested.length <= 4 && tested.slice(1).every((v) => versions.includes(v)));
    assert.deepEqual(tested, [...tested].sort((x, y) => x - y));
    assert.ok(tested.includes(current));
    for (const s of a.scores) for (const k of ["smart", "public", "handoff", "quality"]) assert.ok(s[k] >= 0 && s[k] <= 100, `${a.ai} v${s.version} ${k}`);
    assert.ok(a.scores.every((s) => s.smart < 100));
  }
  assert.ok(bench.changes.some((c) => c.version === current && c.items.length));
  for (const c of bench.changes) for (const key of ["why", "cost", "result"]) assert.ok(c[key]?.length > 20, `v${c.version} ${key}`);
});
