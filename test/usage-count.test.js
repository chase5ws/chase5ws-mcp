import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { readUsageCount, recordUse } from "../src/lib/usage-count.js";

test("recordUse counts names only", () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "uc-")), "u.json");
  recordUse("tools", "memory_log", file);
  recordUse("tools", "memory_log", file);
  recordUse("skills", "team", file);
  recordUse("bogus", "x", file);
  const d = readUsageCount(file);
  assert.equal(d.tools.memory_log.n, 2);
  assert.equal(d.skills.team.n, 1);
  assert.deepEqual(Object.keys(d), ["since", "tools", "skills"]);
});

test("readUsageCount tolerates a missing file", () => {
  const d = readUsageCount("/nonexistent/u.json");
  assert.deepEqual(d.tools, {});
});
