import "./isolate.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  readText, readParsed, exists, ensureDir, writeAtomic, writeIfMissing,
  appendText, listDir, listSubdirs, isSymlink, withLock,
} from "../src/lib/fs.js";

function tmp() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "cov-fs-"));
}

test("readText returns content or null", () => {
  const d = tmp();
  try {
    const f = path.join(d, "a.txt");
    fs.writeFileSync(f, "hi");
    assert.equal(readText(f), "hi");
    assert.equal(readText(path.join(d, "none")), null);
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});

test("readParsed caches by signature and handles missing files", () => {
  const d = tmp();
  try {
    const f = path.join(d, "a.txt");
    let calls = 0;
    const parse = (t) => { calls++; return t === null ? "missing" : t.toUpperCase(); };
    assert.equal(readParsed(f, parse), "missing");
    fs.writeFileSync(f, "abc");
    assert.equal(readParsed(f, parse), "ABC");
    const n = calls;
    assert.equal(readParsed(f, parse), "ABC");
    assert.equal(calls, n);
    fs.writeFileSync(f, "abcdef");
    assert.equal(readParsed(f, parse), "ABCDEF");
    assert.equal(readParsed(d, parse), "missing");
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});

test("exists, ensureDir, writeAtomic, writeIfMissing, appendText", () => {
  const d = tmp();
  try {
    const dir = path.join(d, "x", "y");
    assert.equal(exists(dir), false);
    ensureDir(dir);
    assert.equal(exists(dir), true);
    const f = path.join(dir, "f.txt");
    writeAtomic(f, "one");
    assert.equal(fs.readFileSync(f, "utf8"), "one");
    writeAtomic(f, "two");
    assert.equal(fs.readFileSync(f, "utf8"), "two");
    assert.deepEqual(fs.readdirSync(dir), ["f.txt"]);
    assert.equal(writeIfMissing(f, "no"), false);
    assert.equal(fs.readFileSync(f, "utf8"), "two");
    const g = path.join(d, "n", "g.txt");
    assert.equal(writeIfMissing(g, "new"), true);
    assert.equal(fs.readFileSync(g, "utf8"), "new");
    appendText(g, "+more");
    assert.equal(fs.readFileSync(g, "utf8"), "new+more");
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});

test("listDir, listSubdirs and isSymlink", () => {
  const d = tmp();
  try {
    fs.mkdirSync(path.join(d, "sub"));
    fs.writeFileSync(path.join(d, "f.txt"), "");
    assert.deepEqual(listDir(d).sort(), ["f.txt", "sub"]);
    assert.deepEqual(listSubdirs(d), ["sub"]);
    assert.deepEqual(listDir(path.join(d, "none")), []);
    assert.deepEqual(listSubdirs(path.join(d, "none")), []);
    fs.symlinkSync(path.join(d, "f.txt"), path.join(d, "ln"));
    assert.equal(isSymlink(path.join(d, "ln")), true);
    assert.equal(isSymlink(path.join(d, "f.txt")), false);
    assert.equal(isSymlink(path.join(d, "none")), false);
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});

test("withLock runs fn, releases the lock, and returns the value", () => {
  const d = tmp();
  try {
    const lock = path.join(d, "l.lock");
    assert.equal(withLock(lock, () => 42), 42);
    assert.equal(fs.existsSync(lock), false);
    assert.throws(() => withLock(lock, () => { throw new Error("boom"); }), /boom/);
    assert.equal(fs.existsSync(lock), false);
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});

test("withLock takes over a stale or empty lock", () => {
  const d = tmp();
  try {
    const lock = path.join(d, "l.lock");
    fs.writeFileSync(lock, "");
    assert.equal(withLock(lock, () => "ok"), "ok");
    fs.writeFileSync(lock, "other");
    const old = new Date(Date.now() - 24 * 3600 * 1000);
    fs.utimesSync(lock, old, old);
    assert.equal(withLock(lock, () => "stale"), "stale");
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});

test("withLock rethrows non-EEXIST errors", () => {
  const d = tmp();
  try {
    assert.throws(() => withLock(path.join(d, "no", "dir", "l.lock"), () => 1), (e) => e.code === "ENOENT");
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});
