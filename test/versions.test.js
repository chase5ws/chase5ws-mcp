import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { createWebServer } from "../src/web/server.js";
import { publicIds } from "../src/guest.js";
import { currentVersion, splitVersion, versions, withVersion } from "../src/versions.js";

const server = createWebServer();
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}`;
test.after(() => server.close());

const rpc = async (p, method, params = {}) => {
  const res = await fetch(base + p, { method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) });
  return { status: res.status, body: await res.json() };
};
const INIT = { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } };
const folder = (n) => (n === currentVersion() ? "skills" : `versions/${n}`);
const rulesIn = (n) => fs.readFileSync(`${folder(n)}/RULES.md`, "utf8").match(/^\d+\. .+$/gm).map((l) => l.replace(/^\d+\. /, ""));
const FROZEN = { 1: "c971c3238af879a5", 2: "3ec03bcc1e8d29b3", 3: "a33ddbde77c596f7", 4: "fddf4c8405b5b4b8" };

test("each version serves its own rules, on /vN, /N, /vN/ and /vN/mcp, even at the same time", async () => {
  const jobs = versions().flatMap((n) => [`/v${n}`, `/${n}`, `/V${n}/`, `/v${n}/mcp`].map(async (p) => {
    const { status, body } = await rpc(p, "initialize", INIT);
    assert.equal(status, 200, p);
    assert.equal(body.result.serverInfo.title, `TrainedByChase v${n}`);
    const full = fs.existsSync(`${folder(n)}/SHORT.md`) ? (await rpc(p, "tools/call", { name: "boost", arguments: {} })).body.result.content[0].text : body.result.instructions;
    for (const rule of rulesIn(n)) assert.ok(full.includes(rule), `${p}: ${rule}`);
  }));
  await Promise.all([...jobs, ...jobs]);
});

test("the trial version's instructions fit where an app cuts them off, and name only shared skills", async () => {
  const { instructions } = (await rpc("/v8", "initialize", INIT)).body.result;
  assert.ok(instructions.length <= 4096, `${instructions.length}`);
  const early = instructions.slice(0, 2048);
  for (const text of ["Always-on: how to work", "Is this right?", "Not stated:", "`skill_load`", "`skill_list`", "`boost`"]) assert.ok(early.includes(text), text);
  const shared = withVersion(8, publicIds), named = [...instructions.matchAll(/`([a-z]+(?:-[a-z]+)*)`/g)].map((m) => m[1]).filter((n) => n !== "boost");
  assert.ok(named.length >= 6);
  for (const n of named) assert.ok(shared.includes(n), n);
});

test("skill_load follows the version", async () => {
  for (const n of versions()) {
    const { body } = await rpc(`/v${n}`, "tools/call", { name: "skill_load", arguments: { name: "coding" } });
    assert.ok(body.result.content[0].text.includes(fs.readFileSync(`${folder(n)}/code/coding/SKILL.md`, "utf8").trim()));
  }
});

test("the plain address is the current version, and links stay inside a pinned one", async () => {
  assert.equal((await rpc("/", "initialize", INIT)).body.result.serverInfo.title, `TrainedByChase v${currentVersion()}`);
  assert.ok((await (await fetch(`${base}/v1/s`)).text()).includes(`${base}/v1/s/coding`));
  assert.ok(!(await (await fetch(`${base}/s`)).text()).includes("/v1/"));
  const site = await (await fetch(`${base}/v1/api/site`)).json();
  assert.deepEqual([site.content, site.url, site.versions], [1, `${base}/v1`, versions()]);
  assert.equal((await fetch(`${base}/v1`, { headers: { accept: "text/html" } })).status, 200);
});

test("an unknown version is refused with the list", async () => {
  for (const p of ["/v0", "/v999", "/v999/s"]) {
    const res = await fetch(base + p);
    assert.equal(res.status, 404);
    assert.ok((await res.json()).versions.includes("/v1"));
  }
  assert.equal(splitVersion("/v1x").version, null);
  assert.equal(splitVersion("/s/coding").version, null);
});

test("published old versions never change", () => {
  for (const [n, want] of Object.entries(FROZEN)) {
    const root = `versions/${n}`, hash = crypto.createHash("sha256");
    for (const f of fs.readdirSync(root, { recursive: true }).filter((f) => fs.statSync(path.join(root, f)).isFile() && !f.endsWith(".DS_Store")).sort()) hash.update(f).update(fs.readFileSync(path.join(root, f)));
    assert.equal(hash.digest("hex").slice(0, 16), want, root);
  }
});
