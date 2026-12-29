import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

process.env.EASY_MCP_HOME = fs.mkdtempSync(path.join(os.tmpdir(), "instr-cache-"));
const { createServer, clearInstructionsCache } = await import("../src/server.js");
const { instructions } = await import("../src/instructions.js");

const text = (s) => s.server._instructions;

test("快取的說明文字與直接產生的完全相同，且依 remote/cloud 分開", () => {
  clearInstructionsCache();
  for (const o of [{}, { remote: true }, { remote: true, cloud: true }, { cloud: true }]) {
    assert.equal(text(createServer(o)), instructions(o));
    assert.equal(text(createServer(o)), instructions(o));
  }
});

test("兩個請求的說明與工具清單相同", async () => {
  clearInstructionsCache();
  const a = createServer({ remote: true, cloud: true });
  const b = createServer({ remote: true, cloud: true });
  assert.notEqual(a, b);
  assert.equal(text(a), text(b));
  const names = (s) => Object.keys(s._registeredTools);
  assert.deepEqual(names(a), names(b));
});

test("TTL=0 時每次都重新產生", () => {
  clearInstructionsCache();
  process.env.EASY_MCP_INSTRUCTIONS_TTL_MS = "0";
  try {
    const first = text(createServer({ remote: true }));
    assert.equal(text(createServer({ remote: true })), first);
  } finally { delete process.env.EASY_MCP_INSTRUCTIONS_TTL_MS; }
});

test("每個請求拿到的是各自獨立的 server 實例", () => {
  const s = [createServer({ remote: true, cloud: true }), createServer({ remote: true, cloud: true })];
  assert.notEqual(s[0], s[1]);
  assert.notEqual(s[0]._registeredTools, s[1]._registeredTools);
});
