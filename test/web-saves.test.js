import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { tempProject } from "./helpers.js";

const dir = tempProject();
process.env.EASY_MCP_WEB_SAVES = path.join(dir, "saves");
delete process.env.GITHUB_TOKEN;
const { keepWebSave, mergeRows, restoreWebSaves, webSavesDir } = await import("../src/lib/web-saves.js");
const quiet = { log: () => {} };
const WHEN = "# T\n\n## A\n\n| Skill | W |\n|---|---|\n| `a` | one |\n| `b` | two |\n\n## B\n\n| `c` | three |\n";

function deploy(files) {
  const root = tempProject();
  for (const [rel, text] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true }); fs.writeFileSync(path.join(root, rel), text); }
  return { root, read: (rel) => fs.readFileSync(path.join(root, rel), "utf8") };
}

test("web saves are on only in the server, inside the backed-up memory folder", () => {
  assert.equal(webSavesDir({}), "");
  assert.equal(webSavesDir({ EASY_MCP_HOME: "/h" }), "");
  assert.equal(webSavesDir({ EASY_MCP_HOME: "/data/easy-mcp", EASY_MCP_MEMORY_ROOT: "/data/memory" }), "/data/memory/web-saves");
});

test("a save survives redeploys, and later repo edits are merged row by row", () => {
  const rel = "skills/WHEN.md";
  const saved = WHEN.replace("| `b` | two |", "| `b` | web |").replace("| `c` | three |\n", "| `d` | new |\n");
  assert.equal(keepWebSave(rel, WHEN, saved), true);
  const first = deploy({ [rel]: WHEN });
  assert.deepEqual(restoreWebSaves({ root: first.root, ...quiet }), [rel]);
  assert.equal(first.read(rel), saved);
  assert.deepEqual(restoreWebSaves({ root: first.root, ...quiet }), []);
  const next = deploy({ [rel]: WHEN.replace("| `a` | one |", "| `a` | repo |").replace("| `b` | two |", "| `b` | repo2 |\n| `e` | repo3 |") });
  restoreWebSaves({ root: next.root, ...quiet });
  const text = next.read(rel);
  for (const row of ["| `a` | repo |", "| `b` | web |", "| `d` | new |", "| `e` | repo3 |"]) assert.equal(text.split(row).length, 2, row);
  assert.doesNotMatch(text, /`c`|repo2/);
  const again = deploy({ [rel]: text });
  restoreWebSaves({ root: again.root, ...quiet });
  assert.equal(again.read(rel), text);
});

test("the second save keeps the original base, so a removed row stays removed", () => {
  const rel = "skills/ALWAYS.md";
  const base = "# X\n\n- `team`\n- `old`\n\nnote\n";
  const one = "# X\n\n- `team`\n\nnote\n", two = "# X\n\n- `team`\n- `fresh`\n\nnote\n";
  keepWebSave(rel, base, one);
  keepWebSave(rel, one, two);
  const d = deploy({ [rel]: base });
  restoreWebSaves({ root: d.root, ...quiet });
  assert.equal(d.read(rel), two);
});

test("switches merge without losing either side", () => {
  assert.equal(mergeRows("- `x`: on\n- `y`: on\n", "- `x`: off\n- `y`: on\n", "- `x`: on\n- `y`: off\n"), "- `x`: off\n- `y`: off\n");
});

test("an unreadable save never blocks startup and is kept", () => {
  const file = path.join(process.env.EASY_MCP_WEB_SAVES, "skills__AUTOINSTALL.md.json");
  fs.writeFileSync(file, "{bad");
  const d = deploy({ "skills/AUTOINSTALL.md": "- `x`: on\n" });
  const lines = [];
  restoreWebSaves({ root: d.root, log: (l) => lines.push(l) });
  assert.equal(d.read("skills/AUTOINSTALL.md"), "- `x`: on\n");
  assert.equal(fs.readFileSync(file, "utf8"), "{bad");
  assert.match(lines.join("\n"), /skills\/AUTOINSTALL\.md 套不回去/);
});

test("queueRepoFile records a self-repo save when GitHub is off", async () => {
  const { queueRepoFile, updateRepoFile } = await import("../src/lib/repo.js");
  const rel = "skills/AUTOINSTALL.md", before = "- `x`: on\n";
  const live = deploy({ [rel]: before });
  assert.equal(queueRepoFile(rel, (t) => `${t}- \`zz\`: on\n`, "t", { root: live.root }).github, "off");
  await updateRepoFile(rel, (t) => t.replace("`zz`: on", "`zz`: off"), "t", { root: live.root });
  const d = deploy({ [rel]: before });
  restoreWebSaves({ root: d.root, ...quiet });
  assert.equal(d.read(rel), "- `x`: on\n- `zz`: off\n");
});
