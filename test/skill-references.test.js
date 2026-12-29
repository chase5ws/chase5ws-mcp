import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { skillEntries } from "../src/skills/registry.js";

const NOT_SKILLS = new Set(["adr-tools", "madr-v4", "python-pptx", "fluent-ui-design-tokens"]);
const POINTER = /(?:skill_load[^`\n]{0,40}|load(?:ing)? |→ |: )`([a-z0-9]+(?:-[a-z0-9]+)+)`/g;

function dangling(entries, files) {
  const ids = new Set(entries.flatMap((e) => [e.id, e.name]));
  const found = [];
  for (const file of files) {
    for (const line of fs.readFileSync(file, "utf8").split("\n")) {
      if (/not included|未收錄|not in this repo/i.test(line)) continue;
      for (const m of line.matchAll(POINTER)) if (!ids.has(m[1]) && !NOT_SKILLS.has(m[1])) found.push(`${m[1]} in ${file}`);
    }
  }
  return found;
}

const learnedFiles = skillEntries().map((e) => e.folder && path.join(e.folder, "LEARNED.md")).filter((p) => p && fs.existsSync(p));

test("LEARNED.md files only point at skills that exist", () => {
  assert.deepEqual(dangling(skillEntries(), learnedFiles), []);
});

test("a pointer to a missing skill is reported", () => {
  const tmp = path.join(fs.mkdtempSync(path.join(process.env.TMPDIR || "/tmp", "refs-")), "LEARNED.md");
  fs.writeFileSync(tmp, "- Next step: load `zz-no-such-skill`.\n");
  assert.deepEqual(dangling(skillEntries(), [tmp]), [`zz-no-such-skill in ${tmp}`]);
});
