import crypto from "node:crypto";
import { versionPrefix } from "../versions.js";
import { fresh } from "./limits.js";

export const MAX_BODY = 64 * 1024;

export function sendCached(req, res, data, etag, headers) {
  if (fresh(req, etag)) { res.writeHead(304, { etag, "cache-control": headers["cache-control"] }); return res.end(); }
  return send(res, 200, data, { ...headers, etag });
}

export function safeEqual(a, b) {
  const x = crypto.createHash("sha256").update(String(a)).digest();
  const y = crypto.createHash("sha256").update(String(b)).digest();
  return crypto.timingSafeEqual(x, y);
}

export function checkAuth(header, user, pass) {
  if (!user && !pass) return true;
  const m = /^Basic\s+(.+)$/i.exec(header || "");
  if (!m) return false;
  const raw = Buffer.from(m[1], "base64").toString("utf8");
  const i = raw.indexOf(":");
  if (i < 0) return false;
  return safeEqual(raw.slice(0, i), user || "") & safeEqual(raw.slice(i + 1), pass || "") ? true : false;
}

export function send(res, status, body, headers = {}) {
  const isObj = typeof body === "object" && !Buffer.isBuffer(body);
  res.writeHead(status, { "content-type": isObj ? "application/json; charset=utf-8" : "text/plain; charset=utf-8", "cache-control": "no-store", ...headers });
  res.end(isObj ? JSON.stringify(body) : body);
}

export function readBody(req, max = MAX_BODY) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on("data", (c) => { size += c.length; if (size > max) { reject(Object.assign(new Error("請求太大"), { status: 413 })); req.destroy(); } else chunks.push(c); });
    req.on("end", () => { try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString("utf8")) : {}); } catch { reject(Object.assign(new Error("JSON 格式不對"), { status: 400 })); } });
    req.on("error", reject);
  });
}

export function baseUrl(req) {
  if (process.env.PUBLIC_URL) return process.env.PUBLIC_URL.replace(/\/+$/, "") + versionPrefix();
  const proto = String(req.headers["x-forwarded-proto"] || "http").split(",")[0].trim();
  return `${proto}://${req.headers["x-forwarded-host"] || req.headers.host}${versionPrefix()}`;
}

export function readRaw(req, max = MAX_BODY) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on("data", (c) => { size += c.length; if (size > max) { reject(Object.assign(new Error("請求太大"), { status: 413 })); req.destroy(); } else chunks.push(c); });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}
export async function readForm(req) {
  const text = await readRaw(req);
  const isJson = /json/i.test(req.headers["content-type"] || "");
  if (isJson || /^\s*[[{]/.test(text)) { try { return JSON.parse(text || "{}"); } catch { if (isJson) throw Object.assign(new Error("invalid JSON"), { status: 400, oauth: "invalid_request" }); } }
  const sp = new URLSearchParams(text), out = Object.fromEntries(sp);
  for (const k of ["redirect_uris", "grant_types", "response_types"]) {
    const all = [...sp.getAll(k), ...sp.getAll(`${k}[]`)];
    if (all.length > 1 || sp.has(`${k}[]`)) out[k] = all;
  }
  return out;
}
export const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "content-type, authorization, mcp-protocol-version", "access-control-allow-methods": "GET, POST, OPTIONS" };
