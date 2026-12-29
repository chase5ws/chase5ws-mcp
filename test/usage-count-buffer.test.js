import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { flushUsageCount, readUsageCount, recordUse } from "../src/lib/usage-count.js";

const tmp = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), "uc-buf-")), "u.json");

test("recordUse 不是每次都寫檔，flush 後才落地", () => {
  const file = tmp();
  for (let i = 0; i < 100; i++) recordUse("tools", "memory_log", file);
  assert.equal(fs.existsSync(file), false);
  assert.equal(readUsageCount(file).tools.memory_log.n, 100);
  flushUsageCount(file);
  assert.equal(JSON.parse(fs.readFileSync(file, "utf8")).tools.memory_log.n, 100);
});

test("flush 會和磁碟上別的程序寫的數字相加，不覆蓋", () => {
  const file = tmp();
  fs.writeFileSync(file, JSON.stringify({ since: "2026-01-01", tools: { a: { n: 5, last: "2026-01-02" } }, skills: {} }));
  recordUse("tools", "a", file);
  recordUse("tools", "b", file);
  flushUsageCount(file);
  const d = JSON.parse(fs.readFileSync(file, "utf8"));
  assert.equal(d.tools.a.n, 6);
  assert.equal(d.tools.b.n, 1);
  assert.equal(d.since, "2026-01-01");
});

test("定時器會自己寫出", async () => {
  const file = tmp();
  const old = process.env.USAGE_FLUSH_MS;
  process.env.USAGE_FLUSH_MS = "100";
  try {
    recordUse("skills", "team", file);
    await new Promise((r) => setTimeout(r, 400));
    assert.equal(JSON.parse(fs.readFileSync(file, "utf8")).skills.team.n, 1);
  } finally { if (old === undefined) delete process.env.USAGE_FLUSH_MS; else process.env.USAGE_FLUSH_MS = old; }
});

test("程序正常結束時會補寫，不漏計", () => {
  const file = tmp();
  const code = `import { recordUse } from ${JSON.stringify(path.resolve(import.meta.dirname, "../src/lib/usage-count.js"))}; for (let i=0;i<7;i++) recordUse("tools","x",${JSON.stringify(file)});`;
  const r = spawnSync(process.execPath, ["--input-type=module", "-e", code], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(JSON.parse(fs.readFileSync(file, "utf8")).tools.x.n, 7);
});

test("寫入失敗時計數留在記憶體，不丟", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "uc-fail-"));
  const blocker = path.join(dir, "file");
  fs.writeFileSync(blocker, "x");
  const file = path.join(blocker, "sub", "u.json");
  recordUse("tools", "z", file);
  flushUsageCount(file);
  assert.equal(readUsageCount(file).tools.z.n, 1);
});
