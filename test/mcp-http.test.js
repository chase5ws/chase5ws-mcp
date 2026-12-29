import { test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { tempProject } from "./helpers.js";

process.env.EASY_MCP_HOME = tempProject();
delete process.env.MCP_TOKEN;
const { mcpAllowed, handleMcp, listCacheFields } = await import("../src/mcp-http.js");

const req = (headers = {}) => ({ headers });

test("mcpAllowed without a token: only a loopback host, no path token, no page login", () => {
  for (const host of ["localhost", "localhost:3000", "127.0.0.1:8080", "[::1]:9", "LOCALHOST"]) {
    assert.equal(mcpAllowed(req({ host }), "", { token: "" }), true, host);
  }
  for (const host of ["example.com", "evil-localhost", "localhost.evil.com", "127.0.0.1.evil.com", "", undefined]) {
    assert.equal(mcpAllowed(req({ host }), "", { token: "" }), false, String(host));
  }
  assert.equal(mcpAllowed(req({ host: "localhost" }), "anything", { token: "" }), false, "a path token with no server token is refused");
  assert.equal(mcpAllowed(req({ host: "localhost" }), "", { token: "", webLogin: true }), false, "page login on: /mcp needs OAuth, not an open loopback");
});

test("mcpAllowed with a token: path token or Bearer, nothing else", () => {
  const opt = { token: "t0k" };
  assert.equal(mcpAllowed(req({ host: "localhost" }), "", opt), false, "loopback is not enough once a token is set");
  assert.equal(mcpAllowed(req(), "t0k", opt), true);
  assert.equal(mcpAllowed(req({ authorization: "bearer t0k" }), "", opt), true, "scheme is case-insensitive");
  assert.equal(mcpAllowed(req({ authorization: "Basic t0k" }), "", opt), false);
  assert.equal(mcpAllowed(req({ authorization: "Bearer t0k2" }), "", opt), false);
  assert.equal(mcpAllowed(req({ authorization: "Bearer " }), "", opt), false);
});

function serve() {
  const server = http.createServer(async (rq, rs) => {
    try { await handleMcp(rq, rs); } catch (e) { rs.writeHead(e.status || 500).end(e.message); }
  });
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve({ base: `http://127.0.0.1:${server.address().port}`, close: () => new Promise((r) => { server.closeAllConnections(); server.close(r); }) })));
}

test("handleMcp: GET/DELETE are 405 with Allow: POST, bad JSON is 400, oversize body is rejected, a real tools/list works", async () => {
  const s = await serve();
  try {
    for (const method of ["GET", "DELETE", "PUT"]) {
      const r = await fetch(s.base, { method });
      assert.equal(r.status, 405, method);
      assert.equal(r.headers.get("allow"), "POST");
      assert.equal((await r.json()).error.code, -32000);
    }
    const bad = await fetch(s.base, { method: "POST", headers: { "content-type": "application/json" }, body: "{not json" });
    assert.equal(bad.status, 400);
    assert.equal(await bad.text(), "invalid JSON");
    const big = await fetch(s.base, { method: "POST", headers: { "content-type": "application/json" }, body: `"${"a".repeat(8 * 1024 * 1024 + 10)}"` }).catch((e) => e);
    assert.ok(big instanceof Error || big.status === 413, "oversize body is rejected, never parsed");
    const ok = await fetch(s.base, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
    });
    assert.equal(ok.status, 200);
    const names = (await ok.json()).result.tools.map((t) => t.name);
    assert.deepEqual(names, ["skill_list", "skill_load", "start_here"]);
  } finally { await s.close(); }
});

const post = (base, body, headers = {}) => fetch(base, { method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream", ...headers }, body: JSON.stringify(body) });

test("handleMcp: tools/list is sorted by name and identical across requests", async () => {
  const s = await serve();
  try {
    const a = (await (await post(s.base, { jsonrpc: "2.0", id: 1, method: "tools/list" })).json()).result.tools.map((t) => t.name);
    const b = (await (await post(s.base, { jsonrpc: "2.0", id: 2, method: "tools/list" })).json()).result.tools.map((t) => t.name);
    assert.deepEqual(a, [...a].sort());
    assert.deepEqual(a, b);
  } finally { await s.close(); }
});

test("handleMcp: server/discover answers without initialize, with or without _meta", async () => {
  const s = await serve();
  try {
    for (const params of [undefined, { _meta: { "io.modelcontextprotocol/protocolVersion": "2026-07-28", "io.modelcontextprotocol/clientInfo": { name: "t", version: "1" } } }]) {
      const r = await post(s.base, { jsonrpc: "2.0", id: "d1", method: "server/discover", params }, { "mcp-method": "server/discover" });
      assert.equal(r.status, 200);
      assert.equal(r.headers.get("mcp-session-id"), null);
      const j = await r.json();
      assert.equal(j.id, "d1");
      assert.equal(j.result.resultType, "complete");
      assert.ok(j.result.supportedVersions.includes("2025-06-18"));
      assert.ok(j.result.capabilities.tools);
      assert.equal(typeof j.result.ttlMs, "number");
      assert.equal(j.result.cacheScope, "public");
      assert.ok(j.result._meta["io.modelcontextprotocol/serverInfo"].name);
      assert.equal(typeof j.result.instructions, "string");
    }
  } finally { await s.close(); }
});

test("handleMcp: tools/list carries ttlMs and cacheScope; legacy clients still get tools", async () => {
  const s = await serve();
  try {
    const j = await (await post(s.base, { jsonrpc: "2.0", id: 1, method: "tools/list" })).json();
    assert.equal(j.id, 1);
    assert.ok(j.result.tools.length > 0);
    assert.equal(j.result.ttlMs, 300000);
    assert.equal(j.result.cacheScope, "public");
    const legacy = await post(s.base, { jsonrpc: "2.0", id: 2, method: "tools/list" }, { "mcp-protocol-version": "2025-06-18" });
    assert.equal(legacy.status, 200);
    assert.ok((await legacy.json()).result.tools.length > 0);
  } finally { await s.close(); }
});

test("handleMcp: new-protocol requests are header-checked, legacy ones are not", async () => {
  const s = await serve();
  try {
    const params = { _meta: { "io.modelcontextprotocol/protocolVersion": "2026-07-28" } };
    const body = { jsonrpc: "2.0", id: 3, method: "tools/list", params };
    const none = await post(s.base, body);
    assert.equal(none.status, 400);
    assert.equal((await none.json()).error.code, -32600);
    const wrong = await post(s.base, body, { "mcp-protocol-version": "2025-06-18", "mcp-method": "tools/list" });
    assert.equal(wrong.status, 400);
    const mismatch = await post(s.base, body, { "mcp-protocol-version": "2026-07-28", "mcp-method": "tools/call" });
    assert.equal(mismatch.status, 400);
    const ok = await post(s.base, body, { "mcp-protocol-version": "2026-07-28", "mcp-method": "tools/list" });
    assert.equal(ok.status, 200);
    const j = await ok.json();
    assert.ok(j.result.tools.length > 0);
    assert.equal(j.result.cacheScope, "public");
  } finally { await s.close(); }
});

test("listCacheFields: owner lists are private, others public", () => {
  assert.deepEqual(listCacheFields(false), { ttlMs: 300000, cacheScope: "public" });
  assert.equal(listCacheFields(true).cacheScope, "private");
});

test("handleMcp: legacy initialize handshake and a Mcp-Session-Id header still work", async () => {
  const s = await serve();
  try {
    const init = await post(s.base, { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "legacy", version: "1" } } });
    assert.equal(init.status, 200);
    const j = await init.json();
    assert.ok(j.result.serverInfo.name);
    assert.ok(j.result.capabilities.tools);
    const list = await post(s.base, { jsonrpc: "2.0", id: 2, method: "tools/list" }, { "mcp-session-id": "abc", "mcp-protocol-version": "2025-06-18" });
    assert.equal(list.status, 200);
    assert.ok((await list.json()).result.tools.length > 0);
    const note = await post(s.base, { jsonrpc: "2.0", method: "notifications/initialized" });
    assert.equal(note.status, 202);
  } finally { await s.close(); }
});
