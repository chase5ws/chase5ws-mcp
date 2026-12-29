import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { categories, skillEntries } from "../src/skills/registry.js";

const read = (p) => (fs.existsSync(p) ? fs.readFileSync(p, "utf8") : "");

function orphans(all) {
  const names = new Map(all.map((s) => [s.id, s]));
  for (const s of all) if (!names.has(s.name)) names.set(s.name, s);
  const linked = (body) => [...body.matchAll(/`([a-z0-9][a-z0-9-]*)`/g)].map((m) => names.get(m[1])).filter(Boolean);
  const reached = new Set();
  const queue = all.filter((s) => !s.hidden);
  for (const c of categories()) queue.push(...linked(read(path.join(c.folder, "README.md"))));
  while (queue.length) {
    const s = queue.pop();
    if (reached.has(s.id)) continue;
    reached.add(s.id);
    if (s.folder) queue.push(...linked(read(path.join(s.folder, "SKILL.md")) + read(path.join(s.folder, "LEARNED.md"))));
  }
  return all.filter((s) => s.hidden && !reached.has(s.id)).map((s) => s.id);
}

test("every hidden skill is reachable from a shown skill or its group README through backticked names", () => {
  const found = orphans(skillEntries());
  assert.deepEqual(found, [], `hidden skills no shown skill routes to: ${found.join(", ")}`);
});

test("reverse: a hidden skill nobody names is reported as an orphan", () => {
  const found = orphans([...skillEntries(), { id: "zz-unlinked-skill", name: "zz-unlinked-skill", hidden: true, folder: "" }]);
  assert.deepEqual(found, ["zz-unlinked-skill"]);
});
