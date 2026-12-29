import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

delete process.env.GITHUB_TOKEN;
const OUT = fs.mkdtempSync(path.join(os.tmpdir(), "easy-cloud-"));
process.env.EASY_MCP_OUTPUT_DIR = OUT;
const { ROOT } = await import("../src/config.js");
const reg = await import("../src/skills/registry.js");
const { updateRepoFile } = await import("../src/lib/repo.js");
const { createWebServer } = await import("../src/web/server.js");

const KEEP = ["skills/ALWAYS.md", "skills/WHEN.md"].map((f) => path.join(ROOT, f));
const saved = new Map(KEEP.map((f) => [f, fs.existsSync(f) ? fs.readFileSync(f, "utf8") : null]));
const restore = () => { for (const [f, t] of saved) t === null ? fs.rmSync(f, { force: true }) : fs.writeFileSync(f, t); };

let web, base;
const AUTH = { authorization: "Basic " + Buffer.from("me:secret").toString("base64") };
before(async () => {
  web = createWebServer({ user: "me", pass: "secret" });
  base = await new Promise((r) => web.listen(0, "127.0.0.1", () => r(`http://127.0.0.1:${web.address().port}`)));
});
after(() => { web.close(); restore(); });
const call = (p, opts = {}) => fetch(base + p, { ...opts, headers: { ...AUTH, "x-requested-with": "easy-web", "content-type": "application/json", ...(opts.headers || {}) } });

test("適用情境 and always-on files render and parse", () => {
  const text = "# 適用情境\n\nintro\n\n## 一組\n\n| Skill | 適用情境 |\n|---|---|\n| `coding` | 要賺錢時 |\n| `web-ui-kit` | 做網頁時 |\n\nfooter\n";
  const out = reg.renderWhen(text, { "web-ui-kit": "要設計網頁時", coding: "", "tech-doc": "要研究時" });
  assert.match(out, /intro/); assert.match(out, /## 一組/); assert.match(out, /footer/);
  assert.deepEqual(reg.whenIn(out), { "web-ui-kit": "要設計網頁時", "tech-doc": "要研究時" });
  assert.ok(out.indexOf("`tech-doc`") < out.indexOf("footer"), "rows stay where the table was");
  assert.deepEqual(reg.whenIn(reg.renderWhen(text, {})), reg.whenIn(text), "skills left out keep their row");
  assert.deepEqual(reg.whenIn(reg.renderWhen(null, { coding: "要賺錢時" })), { coding: "要賺錢時" });

  const always = reg.renderAlways(null, ["coding", "web-ui-kit"]);
  assert.deepEqual(reg.alwaysIn(always), ["coding", "web-ui-kit"]);
  assert.deepEqual(reg.alwaysIn(reg.renderAlways(always, [])), []);
});

test("skill settings from the page are checked", () => {
  assert.deepEqual(reg.cleanSettings({ always: ["coding", "coding", " web-ui-kit "], when: { "tech-doc": "  要研究\n一個主題時 ", "web-ui-kit": "" } }),
    { always: ["coding", "web-ui-kit"], when: { "tech-doc": "要研究 一個主題時", "web-ui-kit": "" } });
  assert.throws(() => reg.cleanSettings({ when: { nope: "x" } }), /找不到 skill/);
  assert.throws(() => reg.cleanSettings({ always: ["nope"] }), /找不到 skill/);
  assert.throws(() => reg.cleanSettings({ when: { coding: "a|b" } }), /不能有/);
});

test("skills that need tools start with a check-and-install block", () => {
  assert.match(reg.loadSkill({ name: "coding" }), /先檢查這台電腦[\s\S]*git --version[\s\S]*brew install git gh node python[\s\S]*name: coding/);
  assert.doesNotMatch(reg.loadSkill({ name: "tech-doc" }), /先檢查這台電腦/);
  assert.doesNotMatch(reg.loadSkill({ name: "coding", file: "LEARNED.md" }), /先檢查這台電腦/, "only on SKILL.md");
});

test("a saved list that still names removed skills is ignored, not an error", () => {
  fs.writeFileSync(KEEP[0], reg.renderAlways(fs.readFileSync(KEEP[0], "utf8"), ["team", "coding"]));
  try { assert.deepEqual(reg.alwaysOn(), ["coding"]); } finally { restore(); }
});

test("the page saves skill settings to the repo files", async () => {
  const home = await (await call("/api/home")).json();
  assert.ok("mcp" in home && "github" in home);
  assert.ok(!("sites" in home), "the 收藏 list is gone");
  assert.equal((await call("/api/sites", { method: "PUT", body: JSON.stringify({ sites: [] }) })).status, 404);

  assert.ok(!("triggers" in home), "no trigger words any more");
  const skills = await (await call("/api/skills")).json();
  assert.ok(skills.every((x) => typeof x.when === "string" && x.when), "every listed skill has its 適用情境");
  const when = Object.fromEntries(skills.map((x) => [x.id, x.when]));
  when["tech-doc"] = "要研究一個主題時（網頁改的）";
  const s = await (await call("/api/skill-settings", { method: "PUT", body: JSON.stringify({ always: ["coding"], when }) })).json();
  assert.deepEqual(s.always, ["coding"]);
  assert.deepEqual(reg.alwaysOn(), ["coding"]);
  assert.equal(reg.whenMap()["tech-doc"], "要研究一個主題時（網頁改的）");
  const after = await (await call("/api/skills")).json();
  assert.ok(after.find((x) => x.id === "coding").always);
  assert.equal(after.find((x) => x.id === "tech-doc").when, "要研究一個主題時（網頁改的）");
  assert.match(await (await fetch(base + "/s/g/docs")).text(), /tech-doc.*when: 要研究一個主題時（網頁改的）/);
  assert.match(await (await fetch(base + "/s")).text(), /## Always-on[\s\S]*\/s\/coding/);
  const { instructions } = await import("../src/instructions.js");
  assert.match(instructions(), /Always-on skills.*coding/);
  assert.equal((await call("/api/skill-settings", { method: "PUT", body: JSON.stringify({ when: { nope: "x" } }) })).status, 400);
  assert.match(await (await call("/s/coding")).text(), /先檢查這台電腦/);
  restore();
});

test("remote MCP needs MCP_TOKEN and answers over HTTP", async () => {
  const rpc = (url, body, headers = {}) => fetch(url, { method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream", ...headers }, body: JSON.stringify(body) });
  const init = { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } } };
  delete process.env.MCP_TOKEN;
  const noAuth = await rpc(base + "/mcp", init);
  assert.equal(noAuth.status, 401, "with a page login, /mcp asks for an OAuth sign-in");
  assert.match(noAuth.headers.get("www-authenticate") || "", /resource_metadata=".*\/\.well-known\/oauth-protected-resource\/mcp"/);
  const atRoot = await rpc(base + "/", init);
  assert.equal(atRoot.status, 200, "the bare address is open and read-only");
  assert.match(await atRoot.text(), /Always-on: how to work/);
  const open = await (await rpc(base + "/", { jsonrpc: "2.0", id: 2, method: "tools/list" })).json();
  assert.deepEqual(open.result.tools.map((t) => t.name).sort(), ["boost", "skill_list", "skill_load"]);
  assert.ok(open.result.tools.every((t) => t.annotations.readOnlyHint));
  const expired = await rpc(base + "/", init, { authorization: "Bearer nope" });
  assert.equal(expired.status, 401, "a stale sign-in is asked to sign in again");
  const meta = /resource_metadata="([^"]+)"/.exec(expired.headers.get("www-authenticate") || "")?.[1];
  assert.equal(meta, base + "/.well-known/oauth-protected-resource");
  assert.equal((await (await fetch(meta)).json()).resource, base);
  assert.equal((await (await fetch(base + "/.well-known/oauth-protected-resource/mcp")).json()).resource, base + "/mcp");
  assert.equal((await fetch(base + "/", { headers: { accept: "text/html" } })).status !== 404, true, "a browser still gets the page");
  process.env.MCP_TOKEN = "tok-123";
  try {
    assert.equal((await rpc(base + "/mcp/wrong", init)).status, 404);
    const r = await rpc(base + "/mcp/tok-123", init);
    assert.equal(r.status, 200);
    const j = await r.json();
    assert.equal(j.result.serverInfo.name, "mcp-chase5ws");
    assert.match(j.result.serverInfo.description, /任何 AI 做得更好/);
    assert.match(j.result.serverInfo.icons[0].src, /\/favicon\.png$/);
    assert.match(j.result.instructions, /skill_load/);
    const list = await (await rpc(base + "/mcp", { jsonrpc: "2.0", id: 2, method: "tools/list" }, { authorization: "Bearer tok-123" })).json();
    const names = list.result.tools.map((t) => t.name);
    assert.deepEqual(names, ["skill_list", "skill_load", "start_here"]);
    for (const n of ["skill_always", "skill_when", "skill_trigger", "image_convert", "pdf_merge", "clinic104_reply", "username_search"]) assert.ok(!names.includes(n), n);
    assert.match(j.result.instructions, /rules and skills only/);
    assert.doesNotMatch(j.result.instructions, /clinic104_read_chat/);
    const load = await (await rpc(base + "/mcp/tok-123", { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "skill_load", arguments: { name: "coding" } } })).json();
    assert.match(load.result.content[0].text, /brew install git gh node python/);
    assert.equal((await fetch(base + "/mcp/tok-123")).status, 405);
    const rootList = await (await rpc(base + "/", { jsonrpc: "2.0", id: 4, method: "tools/list" }, { authorization: "Bearer tok-123" })).json();
    assert.ok(rootList.result.tools.some((t) => t.name === "skill_load"), "the bare domain answers MCP calls");
  } finally { delete process.env.MCP_TOKEN; }
});

test("with GITHUB_TOKEN a save commits the change on top of GitHub's copy", async () => {
  const rel = "output/.repo-test.txt";
  const file = path.join(ROOT, rel);
  const realFetch = globalThis.fetch;
  const calls = [];
  let conflict = true;
  globalThis.fetch = async (url, opts = {}) => {
    calls.push({ url: String(url), method: opts.method, body: opts.body && JSON.parse(opts.body) });
    if (opts.method === "GET") return new Response(JSON.stringify({ sha: "s1", content: Buffer.from("remote\n").toString("base64") }), { status: 200 });
    if (conflict) { conflict = false; return new Response("{}", { status: 409 }); }
    return new Response(JSON.stringify({ commit: { html_url: "https://github.com/x/y/commit/1" } }), { status: 200 });
  };
  process.env.GITHUB_TOKEN = "t"; process.env.GITHUB_REPO = "x/y";
  try {
    const r = await updateRepoFile(rel, (t) => t + "added\n", "msg");
    assert.equal(r.github, "committed");
    assert.equal(fs.readFileSync(file, "utf8"), "remote\nadded\n", "local file matches what was committed");
    const puts = calls.filter((c) => c.method === "PUT");
    assert.equal(puts.length, 2, "retried once after a conflict");
    assert.equal(Buffer.from(puts[1].body.content, "base64").toString(), "remote\nadded\n");
    assert.equal(puts[1].body.sha, "s1");
    assert.match(calls[0].url, /\/repos\/x\/y\/contents\/output\/\.repo-test\.txt\?ref=main$/);
    assert.equal((await updateRepoFile(rel, (t) => t, "noop")).github, "unchanged");
  } finally {
    globalThis.fetch = realFetch; delete process.env.GITHUB_TOKEN; delete process.env.GITHUB_REPO;
    fs.rmSync(file, { force: true });
  }
});

test("start_here and /s tell every AI the rules, every skill's 適用情境 and one-time setup", async () => {
  const { startHere, skillRule } = await import("../src/onboarding.js");
  const { instructions, authorRules } = await import("../src/instructions.js");
  const text = startHere({ remote: true });
  for (const s of reg.skillEntries().filter((x) => !x.hidden)) assert.ok(text.includes(`- ${s.name}：${s.when}`), `${s.id} in start_here`);
  assert.doesNotMatch(text, /觸發詞（/);
  assert.ok(authorRules().some((r) => /use-case fits/.test(r)), "the when-to-use rule is an author rule");
  assert.ok(!authorRules().some((r) => /大寫英文字母的代碼/.test(r)), "the old trigger-word rule is gone");
  assert.match(text, /One-time setup[\s\S]*~\/\.claude\/CLAUDE\.md[\s\S]*Instructions for Claude/);
  assert.ok(text.includes(skillRule()));
  assert.match(instructions(), /^# Always-on: how to work/);
  const s = await (await call("/s")).text();
  const slides = await (await fetch(base + "/s/g/slides")).text();
  assert.match(s, /One-time setup/);
  assert.ok(s.includes(skillRule(base)), "the /s page uses its own address");
  assert.match(slides, /\[deck-check\]\([^)]+\/s\/deck-check\)[^\n]*when: Running mechanical text checks/);
  assert.doesNotMatch(s, /## Trigger words/);
});

test("104 and remote-browser routes do not exist", async () => {
  for (const a of ["status", "chats", "chat", "resume", "file"]) assert.equal((await call("/api/c104/" + a)).status, 404, a);
  assert.equal((await call("/api/c104/reply", { method: "POST", body: JSON.stringify({ chat_id: "x", text: "hi" }) })).status, 404);
  assert.equal((await call("/api/remote/c104/state")).status, 404);
  for (const old of ["/104.user.js", "/mcp-embed-extension.zip", "/mcp-embed-sites.json"]) assert.notEqual((await fetch(base + old)).status, 200, old);
  assert.equal((await call("/api/remote-browser")).status, 404);
});

test("author rules come from skills/RULES.md and stay short", async () => {
  const { authorRules } = await import("../src/instructions.js");
  const rules = authorRules();
  const numbered = fs.readFileSync(new URL("../skills/RULES.md", import.meta.url), "utf8").split("\n").filter((l) => /^\s*\d+[.)、]/.test(l)).length;
  assert.equal(rules.length, numbered);
  assert.ok(rules.length >= 5 && rules.length <= 12);
  assert.match(rules[0], /don't know/i);
  assert.ok(rules.some((r) => /never buy/i.test(r)));
});
