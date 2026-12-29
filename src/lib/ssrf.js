import { lookup as dnsLookup } from "node:dns/promises";
import http from "node:http";
import https from "node:https";
import net from "node:net";

const REDIRECTS = new Set([301, 302, 303, 307, 308]);

function ssrfError(msg = "不允許存取內部或保留網址") {
  return Object.assign(new Error(msg), { status: 400, code: "SSRF_BLOCKED" });
}

function isPrivateIpv4Octets(a, b, c) {
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 0 && (c === 0 || c === 2)) return true;
  if (a === 192 && b === 168) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a === 198 && b === 51 && c === 100) return true;
  if (a === 203 && b === 0 && c === 113) return true;
  if (a >= 224) return true;
  return false;
}

function parseIpv6Words(raw) {
  let s = raw.toLowerCase();
  if (s.includes(".")) {
    const idx = s.lastIndexOf(":");
    if (idx < 0) return null;
    const v4 = s.slice(idx + 1);
    if (net.isIP(v4) !== 4) return null;
    const [a, b, c, d] = v4.split(".").map(Number);
    s = `${s.slice(0, idx + 1)}${((a << 8) | b).toString(16)}:${((c << 8) | d).toString(16)}`;
  }
  const parts = s.split("::");
  if (parts.length > 2) return null;
  const left = parts[0] ? parts[0].split(":") : [];
  const right = parts.length === 2 && parts[1] ? parts[1].split(":") : [];
  const missing = 8 - left.length - right.length;
  if (parts.length === 1 ? missing !== 0 : missing < 1) return null;
  const full = [...left, ...Array(Math.max(0, missing)).fill("0"), ...right];
  if (full.length !== 8) return null;
  const words = [];
  for (const g of full) {
    if (!/^[0-9a-f]{1,4}$/.test(g)) return null;
    words.push(parseInt(g, 16));
  }
  return words;
}

function wordsToIpv4Private(hi, lo) {
  return isPrivateIpv4Octets((hi >> 8) & 255, hi & 255, (lo >> 8) & 255);
}

export function isPrivateIp(ip) {
  const bare = String(ip || "").trim().replace(/^\[|\]$/g, "").split("%")[0];
  const fam = net.isIP(bare);
  if (fam === 4) {
    const [a, b, c] = bare.split(".").map(Number);
    return isPrivateIpv4Octets(a, b, c);
  }
  if (fam === 6) {
    const w = parseIpv6Words(bare);
    if (!w) return true;
    const z = (n) => w.slice(0, n).every((x) => x === 0);
    if (z(8)) return true;
    if (z(7) && w[7] === 1) return true;
    if (z(6)) return wordsToIpv4Private(w[6], w[7]);
    if (z(5) && w[5] === 0xffff) return wordsToIpv4Private(w[6], w[7]);
    if (z(4) && w[4] === 0xffff && w[5] === 0) return wordsToIpv4Private(w[6], w[7]);
    if (w[0] === 0x0064 && w[1] === 0xff9b && w[2] === 0 && w[3] === 0 && w[4] === 0 && w[5] === 0) {
      return wordsToIpv4Private(w[6], w[7]);
    }
    if (w[0] === 0x0064 && w[1] === 0xff9b && w[2] === 1) return true;
    if (w[0] === 0x0100 && w[1] === 0 && w[2] === 0 && w[3] === 0) return true;
    if (w[0] === 0x2001 && w[1] === 0x0000) return true;
    if (w[0] === 0x2001 && w[1] === 0x0db8) return true;
    if (w[0] === 0x2002) return wordsToIpv4Private(w[1], w[2]);
    if ((w[0] & 0xfe00) === 0xfc00) return true;
    if ((w[0] & 0xffc0) === 0xfe80) return true;
    if ((w[0] & 0xffc0) === 0xfec0) return true;
    if ((w[0] & 0xff00) === 0xff00) return true;
    return false;
  }
  return true;
}

export function isPrivateHostname(hostname) {
  const h = String(hostname || "").trim().toLowerCase().replace(/\.+$/, "");
  if (!h) return true;
  const bare = h.replace(/^\[|\]$/g, "");
  if (net.isIP(bare)) return isPrivateIp(bare);
  if (/^(localhost|.*\.localhost|.*\.local|.*\.internal|.*\.arpa)$/.test(bare)) return true;
  if (!bare.includes(".")) return true;
  if (/^(0x[0-9a-f]+|0[0-7]+|\d+)(\.(0x[0-9a-f]+|0[0-7]+|\d+)){0,3}$/.test(bare)) return true;
  return false;
}

export function allowPrivateUrls(env = process.env) {
  return env.EASY_MCP_ALLOW_PRIVATE_JOBS === "1" && env.NODE_ENV !== "production" && !env.RAILWAY_ENVIRONMENT;
}

export function assertPublicHostname(hostname, msg) {
  if (isPrivateHostname(hostname)) throw ssrfError(msg);
}

export async function resolvePublicHost(hostname, { lookup = dnsLookup, allowPrivate = false, msg } = {}) {
  const bare = String(hostname || "").trim().toLowerCase().replace(/^\[|\]$/g, "").replace(/\.+$/, "");
  if (!bare) throw ssrfError(msg);
  const ipFamily = net.isIP(bare);
  if (ipFamily) {
    if (!allowPrivate && isPrivateIp(bare)) throw ssrfError(msg);
    return [{ address: bare, family: ipFamily }];
  }
  if (!allowPrivate) assertPublicHostname(bare, msg);
  let records;
  try {
    records = await lookup(bare, { all: true, verbatim: true });
  } catch (e) {
    throw Object.assign(new Error(`DNS 解析失敗：${bare}`), { status: 400, cause: e });
  }
  const list = Array.isArray(records) ? records : records ? [records] : [];
  if (!list.length) throw Object.assign(new Error(`DNS 解析失敗：${bare}`), { status: 400 });
  if (!allowPrivate) {
    for (const r of list) {
      if (!r?.address || isPrivateIp(r.address)) throw ssrfError(msg);
    }
  }
  return list;
}

function requestOnce(u, picked, { method, headers, timeoutMs, maxBytes, signal, validateResponse }) {
  return new Promise((resolve, reject) => {
    const isHttps = u.protocol === "https:";
    const mod = isHttps ? https : http;
    const bare = u.hostname.replace(/^\[|\]$/g, "");
    let settled = false;
    const done = (fn, val) => { if (!settled) { settled = true; fn(val); } };
    const pinnedLookup = (_host, opts, cb) => {
      const callback = typeof opts === "function" ? opts : cb;
      if (opts && typeof opts === "object" && opts.all) callback(null, [{ address: picked.address, family: picked.family }]);
      else callback(null, picked.address, picked.family);
    };
    const req = mod.request(u, {
      method,
      headers,
      agent: false,
      lookup: pinnedLookup,
      ...(isHttps && !net.isIP(bare) ? { servername: bare } : {}),
    }, (res) => {
      const status = res.statusCode || 0;
      const outHeaders = new Headers();
      for (const [k, v] of Object.entries(res.headers)) {
        if (Array.isArray(v)) { for (const item of v) outHeaders.append(k, item); }
        else if (v !== undefined) outHeaders.set(k, v);
      }
      const isRedirect = REDIRECTS.has(status) && Boolean(outHeaders.get("location"));
      if (!isRedirect) {
        const cl = Number(outHeaders.get("content-length"));
        if (maxBytes && Number.isFinite(cl) && cl > maxBytes) {
          res.destroy();
          req.destroy();
          return done(reject, Object.assign(new Error("回應內容超過大小上限"), { status: 400, code: "RESPONSE_TOO_LARGE" }));
        }
        if (validateResponse) {
          try {
            validateResponse({ status, headers: outHeaders, url: u.href });
          } catch (err) {
            res.destroy();
            req.destroy();
            return done(reject, err);
          }
        }
      }
      const chunks = [];
      let total = 0;
      res.on("data", (chunk) => {
        total += chunk.length;
        if (maxBytes && total > maxBytes) {
          res.destroy();
          req.destroy();
          return done(reject, Object.assign(new Error("回應內容超過大小上限"), { status: 400, code: "RESPONSE_TOO_LARGE" }));
        }
        chunks.push(chunk);
      });
      res.on("end", () => {
        const body = status === 204 || status === 304 || method === "HEAD" ? null : Buffer.concat(chunks);
        done(resolve, { status, headers: outHeaders, body });
      });
      res.on("error", (e) => done(reject, e));
    });
    const timer = timeoutMs ? setTimeout(() => { req.destroy(Object.assign(new Error("連線逾時"), { code: "ETIMEDOUT" })); }, timeoutMs) : null;
    const onAbort = () => req.destroy(signal.reason || new Error("aborted"));
    if (signal) {
      if (signal.aborted) { if (timer) clearTimeout(timer); return onAbort(); }
      signal.addEventListener("abort", onAbort, { once: true });
    }
    const cleanup = () => {
      if (timer) clearTimeout(timer);
      if (signal) signal.removeEventListener("abort", onAbort);
    };
    req.on("close", cleanup);
    req.on("error", (e) => { cleanup(); done(reject, e); });
    req.end();
  });
}

export async function safeFetch(input, opts = {}) {
  const {
    method = "GET",
    headers = {},
    redirect = "error",
    maxRedirects = 5,
    timeoutMs = 10_000,
    maxBytes = 0,
    signal,
    lookup = dnsLookup,
    allowPrivate = false,
    validateResponse,
  } = opts;
  let current = input instanceof URL ? new URL(input.href) : new URL(String(input));
  for (let hop = 0; hop <= maxRedirects; hop++) {
    if (current.protocol !== "http:" && current.protocol !== "https:") {
      throw Object.assign(new Error("只支援 http / https 網址"), { status: 400 });
    }
    const addrs = await resolvePublicHost(current.hostname, { lookup, allowPrivate });
    const raw = await requestOnce(current, addrs[0], { method, headers, timeoutMs, maxBytes, signal, validateResponse });
    const loc = raw.headers.get("location");
    if (REDIRECTS.has(raw.status) && loc) {
      if (redirect === "error") throw Object.assign(new Error("不允許重新導向"), { status: 400, code: "REDIRECT_BLOCKED" });
      if (redirect === "manual") {
        const resp = new Response(raw.body, { status: raw.status, headers: raw.headers });
        Object.defineProperty(resp, "url", { value: current.href });
        return resp;
      }
      if (hop === maxRedirects) throw Object.assign(new Error("重新導向次數過多"), { status: 400 });
      current = new URL(loc, current);
      continue;
    }
    const resp = new Response(raw.body, { status: raw.status, headers: raw.headers });
    Object.defineProperty(resp, "url", { value: current.href });
    return resp;
  }
  throw Object.assign(new Error("重新導向次數過多"), { status: 400 });
}
