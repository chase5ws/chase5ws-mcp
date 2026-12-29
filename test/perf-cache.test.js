import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { listSubdirs, readParsed } from "../src/lib/fs.js";
import { categories, findEntry, skillEntries } from "../src/skills/registry.js";

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "perf-cache-"));

test("readParsed re-parses when the file changes, and handles missing files", () => {
  const dir = tmp();
  const file = path.join(dir, "a.md");
  let calls = 0;
  const parse = (t) => { calls++; return { text: t }; };
  assert.deepEqual(readParsed(file, parse), { text: null });
  fs.writeFileSync(file, "one");
  assert.equal(readParsed(file, parse).text, "one");
  const before = calls;
  assert.equal(readParsed(file, parse).text, "one");
  assert.equal(calls, before, "unchanged file is not parsed again");
  fs.writeFileSync(file, "two!");
  assert.equal(readParsed(file, parse).text, "two!");
  fs.rmSync(file);
  assert.equal(readParsed(file, parse).text, null);
  fs.mkdirSync(file);
  assert.equal(readParsed(file, parse).text, null, "a directory reads as missing");
});

test("listSubdirs skips plain files and returns [] for a missing folder", () => {
  const dir = tmp();
  fs.mkdirSync(path.join(dir, "x"));
  fs.writeFileSync(path.join(dir, "README.md"), "");
  assert.deepEqual(listSubdirs(dir), ["x"]);
  assert.deepEqual(listSubdirs(path.join(dir, "nope")), []);
});

test("skill registry sees edits, new and removed skills right away", () => {
  const root = tmp();
  const old = process.env.EASY_MCP_SKILLS_DIR;
  process.env.EASY_MCP_SKILLS_DIR = root;
  try {
    fs.writeFileSync(path.join(root, "NOTES.md"), "not a skill");
    const cat = path.join(root, "perfgroup");
    fs.mkdirSync(path.join(cat, "perf-one"), { recursive: true });
    fs.writeFileSync(path.join(cat, "README.md"), "---\nkeyword: perfgroup\nlabel: 效能\n---\n| Skill | tag | what | x |\n|---|---|---|---|\n| `perf-one` | t1 | first | x |\n");
    fs.writeFileSync(path.join(cat, "perf-one", "SKILL.md"), "---\nname: perf-one\ndescription: first version\n---\nbody");
    const get = () => skillEntries().find((s) => s.id === "perf-one");
    assert.equal(get().description, "first version");
    assert.equal(get().keyword, "perfgroup");
    assert.equal(get().what, "first");
    fs.writeFileSync(path.join(cat, "perf-one", "SKILL.md"), "---\nname: perf-one\ndescription: second version, longer\n---\nbody");
    assert.equal(get().description, "second version, longer");
    fs.writeFileSync(path.join(cat, "README.md"), "---\nkeyword: perfgroup\nlabel: 效能二\n---\n| Skill | tag | what | x |\n|---|---|---|---|\n| `perf-one` | t2 | changed | x |\n");
    assert.equal(get().label, "效能二");
    assert.equal(get().what, "changed");
    assert.equal(categories().find((c) => c.keyword === "perfgroup").label, "效能二");
    fs.mkdirSync(path.join(cat, "perf-two"));
    fs.writeFileSync(path.join(cat, "perf-two", "SKILL.md"), "---\nname: perf-two\n---\n");
    assert.equal(findEntry("perf-two").keyword, "perfgroup");
    fs.rmSync(path.join(cat, "perf-one"), { recursive: true });
    assert.equal(get(), undefined);
    assert.ok(!skillEntries().some((s) => s.id === "NOTES.md"));
  } finally {
    if (old === undefined) delete process.env.EASY_MCP_SKILLS_DIR; else process.env.EASY_MCP_SKILLS_DIR = old;
  }
});
