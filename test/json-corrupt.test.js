import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { readJsonSafe, writeAtomic, writeJsonAtomic } from "../src/lib/fs.js";

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "json-corrupt-"));

function quiet(fn) {
  const orig = console.error;
  console.error = () => {};
  try { return fn(); } finally { console.error = orig; }
}

test("readJsonSafe: 不存在回預設值", () => {
  const d = tmp();
  assert.deepEqual(readJsonSafe(path.join(d, "a.json"), { x: 1 }), { x: 1 });
});

test("readJsonSafe: 損毀改名保留並回預設值", () => {
  const d = tmp();
  const f = path.join(d, "a.json");
  fs.writeFileSync(f, "{broken");
  assert.deepEqual(quiet(() => readJsonSafe(f, {})), {});
  assert.equal(fs.existsSync(f), false);
  const kept = fs.readdirSync(d).filter((n) => n.startsWith("a.json.corrupt-"));
  assert.equal(kept.length, 1);
  assert.equal(fs.readFileSync(path.join(d, kept[0]), "utf8"), "{broken");
});

test("readJsonSafe: validate 不過視同損毀", () => {
  const d = tmp();
  const f = path.join(d, "a.json");
  fs.writeFileSync(f, "[1]");
  assert.deepEqual(quiet(() => readJsonSafe(f, {}, { validate: (v) => !Array.isArray(v) })), {});
  assert.ok(fs.readdirSync(d).some((n) => n.includes(".corrupt-")));
});

test("readJsonSafe: 讀取權限錯誤要拋錯且檔案不動", { skip: process.getuid?.() === 0 }, () => {
  const d = tmp();
  const f = path.join(d, "a.json");
  fs.writeFileSync(f, '{"ok":1}');
  fs.chmodSync(f, 0o000);
  try {
    assert.throws(() => readJsonSafe(f, {}), (e) => e.code === "EACCES");
  } finally { fs.chmodSync(f, 0o600); }
  assert.equal(fs.readFileSync(f, "utf8"), '{"ok":1}');
});

test("writeAtomic: mode 與 fsync", () => {
  const d = tmp();
  const f = path.join(d, "w.txt");
  writeAtomic(f, "hi", { mode: 0o600, fsync: true });
  assert.equal(fs.readFileSync(f, "utf8"), "hi");
  assert.equal(fs.statSync(f).mode & 0o777, 0o600);
  assert.deepEqual(fs.readdirSync(d), ["w.txt"]);
  writeJsonAtomic(path.join(d, "n", "j.json"), { a: 1 });
  assert.equal(fs.readFileSync(path.join(d, "n", "j.json"), "utf8"), '{"a":1}');
});
