import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createWebServer } from "../src/web/server.js";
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

test("the first page shows the score with and without this MCP, losses included", async () => {
  const html = await (await fetch(base)).text();
  const { bench } = await (await fetch(`${base}/api/site`)).json();
  const keys = [.../const COMPARED = (\[.*\]);/.exec(html)[1].matchAll(/\["([a-z]+)", /g)].map((m) => m[1]);
  assert.deepEqual(keys, ["smart", "ask", "public", "follow", "honest", "handoff", "sa", "quality", "architecture", "thinking", "oop", "security"]);
  const [claude] = bench.ais;
  assert.equal(claude.ai, "claude");
  assert.equal(claude.scores[0].version, 0);
  assert.equal(claude.ranges[0].length, 2);
  for (const s of [claude.scores[0], claude.scores.at(-1)]) for (const k of keys) assert.ok(Number.isFinite(s[k]), k);
  assert.ok(html.includes("return compareBlock() + "));
});

test("the Benchmark tab compares at most the newest three versions with real results", async () => {
  const { bench, versions, current } = await (await fetch(`${base}/api/site`)).json();
  assert.ok(bench.ais.length > 0);
  for (const a of bench.ais) {
    const tested = a.scores.map((s) => s.version);
    assert.equal(tested[0], 0);
    assert.ok(tested.length >= 3 && tested.length <= 4 && tested.slice(1).every((v) => versions.includes(v)));
    assert.deepEqual(tested, [...tested].sort((x, y) => x - y));
    assert.equal(tested.at(-1), current);
    for (const s of a.scores) for (const k of ["smart", "public", "handoff", "quality"]) assert.ok(s[k] >= 0 && s[k] <= 100, `${a.ai} v${s.version} ${k}`);
    assert.ok(a.scores.every((s) => s.smart < 100));
  }
  assert.ok(bench.changes.some((c) => c.version === current && c.items.length));
});
