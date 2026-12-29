import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { createHash, timingSafeEqual, webcrypto } from "node:crypto";
import { SUPPORTED_PROTOCOL_VERSIONS } from "@modelcontextprotocol/sdk/types.js";
import { createServer } from "./server.js";
import { createGuestServer } from "./guest.js";

if (!globalThis.crypto) globalThis.crypto = webcrypto;

const MAX_BODY = 8 * 1024 * 1024;
const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i;

const digest = (s) => createHash("sha256").update(String(s ?? "")).digest();
const safeEqual = (a, b) => timingSafeEqual(digest(a), digest(b));

export function mcpAllowed(req, pathToken, { token = process.env.MCP_TOKEN, webLogin = false } = {}) {
  if (token) {
    const bearer = /^Bearer\s+(.+)$/i.exec(req.headers.authorization || "")?.[1];
    const a = safeEqual(pathToken, token), b = bearer !== undefined && safeEqual(bearer, token);
    return a || b;
  }
  return !webLogin && !pathToken && LOCAL_HOST.test(req.headers.host || "");
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on("data", (c) => { size += c.length; if (size > MAX_BODY) { reject(Object.assign(new Error("request too large"), { status: 413 })); req.destroy(); } else chunks.push(c); });
    req.on("end", () => { try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString("utf8")) : undefined); } catch { reject(Object.assign(new Error("invalid JSON"), { status: 400 })); } });
    req.on("error", reject);
  });
}

const DISCOVER_TTL_MS = 3600000;
const NEW_PROTOCOL = "2026-07-28";
const VERSION_META = "io.modelcontextprotocol/protocolVersion";
export const LIST_CACHE = { ttlMs: 300000 };
const LIST_METHODS = ["tools/list", "prompts/list", "resources/list"];

export function newProtocolVersion(body) {
  const v = body && !Array.isArray(body) ? body.params?._meta?.[VERSION_META] : undefined;
  return typeof v === "string" && v >= NEW_PROTOCOL ? v : undefined;
}

export function checkNewProtocolHeaders(headers, body) {
  const v = newProtocolVersion(body);
  if (!v || body.method === "server/discover") return null;
  if (headers["mcp-protocol-version"] !== v) return `MCP-Protocol-Version header must be ${v}`;
  if (headers["mcp-method"] !== undefined && headers["mcp-method"] !== body.method) return "Mcp-Method header does not match request method";
  if (headers["mcp-method"] === undefined) return "Mcp-Method header is required";
  return null;
}

export function listCacheFields(owner) {
  return { ttlMs: LIST_CACHE.ttlMs, cacheScope: owner ? "private" : "public" };
}

export function discoverResult(server) {
  const info = server.server._serverInfo;
  return {
    resultType: "complete",
    supportedVersions: SUPPORTED_PROTOCOL_VERSIONS,
    capabilities: server.server.getCapabilities(),
    instructions: server.server._instructions,
    ttlMs: DISCOVER_TTL_MS,
    cacheScope: "public",
    _meta: { "io.modelcontextprotocol/serverInfo": { name: info.name, version: info.version } },
  };
}

export async function handleMcp(req, res, { owner = false, guest = false } = {}) {
  if (req.method !== "POST") {
    res.writeHead(405, { allow: "POST", "content-type": "application/json" });
    return res.end(JSON.stringify({ jsonrpc: "2.0", error: { code: -32000, message: "Method not allowed (stateless server: POST only)" }, id: null }));
  }
  const body = await readJson(req);
  const server = guest ? createGuestServer() : createServer({ remote: Boolean(process.env.EASY_MCP_MEMORY_ROOT), cloud: process.env.MCP_ALL_TOOLS !== "1" });
  if (body && !Array.isArray(body) && body.method === "server/discover" && body.id !== undefined) {
    const out = JSON.stringify({ jsonrpc: "2.0", id: body.id, result: discoverResult(server) });
    server.close();
    res.writeHead(200, { "content-type": "application/json" });
    return res.end(out);
  }
  const headerError = checkNewProtocolHeaders(req.headers, body);
  if (headerError) {
    server.close();
    res.writeHead(400, { "content-type": "application/json" });
    return res.end(JSON.stringify({ jsonrpc: "2.0", id: body?.id ?? null, error: { code: -32600, message: headerError } }));
  }
  const listHandler = body && !Array.isArray(body) && body.id !== undefined && LIST_METHODS.includes(body.method) ? server.server._requestHandlers.get(body.method) : undefined;
  if (listHandler) {
    let out;
    try {
      const result = await listHandler({ jsonrpc: "2.0", id: body.id, method: body.method, params: body.params }, {});
      out = { jsonrpc: "2.0", id: body.id, result: { ...result, ...listCacheFields(owner) } };
    } catch (e) {
      out = { jsonrpc: "2.0", id: body.id, error: { code: e.code ?? -32603, message: e.message } };
    }
    server.close();
    res.writeHead(200, { "content-type": "application/json" });
    return res.end(JSON.stringify(out));
  }
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  res.on("close", () => { transport.close(); server.close(); });
  await server.connect(transport);
  await transport.handleRequest(req, res, body);
}
