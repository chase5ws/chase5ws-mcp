import crypto from "node:crypto";
import { noteFail, storedSecret, tooManyFails } from "./session.js";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { turnstileWidget } from "./turnstile.js";
import { hotp } from "./totp.js";
import { assertPublicHostname, resolvePublicHost, safeFetch } from "../lib/ssrf.js";
import { guardedRecoveryHint } from "../lib/fs.js";

export const ACCESS_TTL = 3600_000;
export const REFRESH_TTL = null;
export const REFRESH_GRACE = 60_000;
const USED_TTL = 7 * 86_400_000;
const USED_MAX = 50;
const expired = (v, now) => v.exp != null && v.exp < now;
const CODE_TTL = 5 * 60_000;
const MAX_CLIENTS = 100;

export const oauthFile = () => process.env.OAUTH_FILE
  || path.join(process.env.EASY_MCP_HOME || path.join(os.homedir(), ".easy-mcp"), "oauth.json");
const sha = (s) => crypto.createHash("sha256").update(String(s)).digest("hex");
const rand = (n = 32) => crypto.randomBytes(n).toString("base64url");
const oauthErr = (status, error, description) => Object.assign(new Error(description || error), { status, oauth: error });

const empty = () => ({ twofa: null, clients: {}, codes: {}, tokens: {}, grants: {}, allowedRedirects: [], blocked: [], unknown: [] });
const storeError = (msg) => Object.assign(new Error(msg), { status: 503, oauth: "temporarily_unavailable", store: true });
const markerFile = () => `${oauthFile()}.seen`;
const corruptCopies = () => {
  const file = oauthFile();
  try { return fs.readdirSync(path.dirname(file)).filter((n) => n.startsWith(`${path.basename(file)}.corrupt-`)); } catch { return []; }
};
function load() {
  const file = oauthFile();
  let text;
  try { text = fs.readFileSync(file, "utf8"); } catch (e) {
    if (e.code !== "ENOENT") throw storeError(`oauth.json 讀不了（${e.code}），已拒絕登入，請看伺服器日誌`);
    if (corruptCopies().length) {
      console.error(`oauth.json 先前損毀並已改名保留（oauth.json.corrupt-*），登入已拒絕。${guardedRecoveryHint("oauth.json")}`);
      throw storeError("oauth.json 先前壞掉並已改名保留（oauth.json.corrupt-*），已拒絕登入；請人工確認後再處理");
    }
    if (fs.existsSync(markerFile())) {
      console.error(`oauth.json 不見了但存在 oauth.json.seen 標記，登入已拒絕。${guardedRecoveryHint("oauth.json")}`);
      throw storeError("oauth.json 不見了，但這台以前存過，可能開過 2FA，已拒絕登入；請從備份還原");
    }
    return empty();
  }
  try {
    const v = JSON.parse(text);
    if (!v || typeof v !== "object" || Array.isArray(v)) throw new Error("not an object");
    return { ...empty(), ...v };
  } catch {
    const kept = `${file}.corrupt-${new Date().toISOString().replace(/[:.]/g, "-")}`;
    try { fs.renameSync(file, kept); } catch {}
    console.error(`oauth.json 解析失敗，已改名保留為 ${path.basename(kept)}；登入已拒絕，不會當成沒開 2FA。${guardedRecoveryHint("oauth.json")}`);
    throw storeError("oauth.json 壞掉了，已改名保留（oauth.json.corrupt-*），已拒絕登入；請人工確認後再處理");
  }
}
let readCache = null;
const readStamp = () => {
  try { const st = fs.statSync(oauthFile(), { bigint: true }); return `${oauthFile()}:${st.ino}:${st.size}:${st.mtimeNs}:${st.ctimeNs}`; } catch { return ""; }
};
function loadCached() {
  const stamp = readStamp();
  if (!stamp) { readCache = null; return load(); }
  if (readCache && readCache.stamp === stamp) return readCache.db;
  const db = load();
  readCache = { stamp, db };
  return db;
}
function save(db, now = Date.now()) {
  readCache = null;
  for (const [k, v] of Object.entries(db.codes)) if (v.exp < now) delete db.codes[k];
  for (const [k, v] of Object.entries(db.tokens)) {
    if (expired(v, now)) delete db.tokens[k];
  }
  const used = {};
  for (const [k, v] of Object.entries(db.tokens)) if (v.type === "refresh_used") (used[v.grant] ||= []).push([k, v.used || 0]);
  for (const list of Object.values(used)) {
    if (list.length <= USED_MAX) continue;
    list.sort((a, b) => a[1] - b[1]);
    for (const [k] of list.slice(0, list.length - USED_MAX)) delete db.tokens[k];
  }
  const file = oauthFile();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp-${process.pid}`;
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2), { mode: 0o600 });
  fs.renameSync(tmp, file);
  try { if (!fs.existsSync(markerFile())) fs.writeFileSync(markerFile(), "", { mode: 0o600 }); } catch {}
}

const keyTexts = () => [...new Set([storedSecret(), process.env.TOTP_KEY, process.env.WEB_PASSWORD].filter(Boolean))];
function seal(text) {
  const salt = crypto.randomBytes(16), iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", crypto.scryptSync(storedSecret(), salt, 32), iv);
  const data = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return { salt: salt.toString("base64"), iv: iv.toString("base64"), tag: c.getAuthTag().toString("base64"), data: data.toString("base64") };
}
function unseal(box, info = {}) {
  if (box.plain != null) { info.old = true; return box.plain; }
  const [salt, iv, tag, data] = ["salt", "iv", "tag", "data"].map((k) => Buffer.from(box[k], "base64"));
  for (const [i, key] of keyTexts().entries()) {
    try {
      const d = crypto.createDecipheriv("aes-256-gcm", crypto.scryptSync(key, salt, 32), iv);
      d.setAuthTag(tag);
      const text = Buffer.concat([d.update(data), d.final()]).toString("utf8");
      info.old = i > 0;
      return text;
    } catch {}
  }
  throw new Error("OAuth 資料解不開：加密金鑰換過了");
}

const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
function base32(buf) {
  let bits = 0, value = 0, out = "";
  for (const b of buf) { value = (value << 8) | b; bits += 8; while (bits >= 5) { out += B32[(value >>> (bits - 5)) & 31]; bits -= 5; } }
  return bits ? out + B32[(value << (5 - bits)) & 31] : out;
}

function qrSvg(text) {
  const py = process.env.CLINIC104_PYTHON || "python3";
  const r = spawnSync(py, ["-c", "import sys,qrcode,qrcode.image.svg as s;sys.stdout.write(qrcode.make(sys.argv[1],image_factory=s.SvgPathImage,box_size=8,border=2).to_string(encoding='unicode'))", text], { encoding: "utf8", timeout: 10_000 });
  return r.status === 0 && r.stdout.startsWith("<") ? r.stdout : null;
}

export function twofaStatus() {
  let db;
  try { db = load(); } catch (e) { return { enabled: false, login: true, pending: false, unreadable: false, off: twofaSwitchedOff(), broken: e.message }; }
  return { enabled: Boolean(db.twofa?.confirmed), login: loginTwofaOn(), pending: Boolean(db.twofa && !db.twofa.login), unreadable: twofaUnreadable(), off: twofaSwitchedOff() };
}

const twofaSwitchedOff = (env = process.env) => /^(off|0|false|no)$/i.test(String(env.LOGIN_2FA || "").trim());
let twofaCache = null;
const BLOCKED = { on: true, epoch: "store-blocked", blocked: true };
const fileStamp = () => { try { const st = fs.statSync(oauthFile()); return `${oauthFile()}:${st.mtimeMs}:${st.size}`; } catch { return ""; } };
function loginTwofa() {
  if (twofaSwitchedOff()) return { on: false, epoch: "" };
  const before = fileStamp();
  if (!before) {
    try { load(); } catch { return BLOCKED; }
    return { on: false, epoch: "" };
  }
  if (twofaCache?.stamp === before) return twofaCache;
  let db;
  try { db = load(); } catch { return BLOCKED; }
  const on = Boolean(db.twofa?.confirmed && db.twofa.login) && twofaUsable();
  twofaCache = { stamp: fileStamp(), on, epoch: on ? String(db.twofa.created || "") : "" };
  return twofaCache;
}
export const loginTwofaOn = () => loginTwofa().on;
export const twofaEpoch = () => loginTwofa().epoch;

export function twofaSetup({ label = "easy-mcp", issuer = "easy-mcp" } = {}) {
  const db = load();
  if (db.twofa?.confirmed && db.twofa.login && !twofaUnreadable()) throw Object.assign(new Error("2FA 已經啟用；要換手機請先「重設」"), { status: 400 });
  const secret = base32(crypto.randomBytes(20));
  db.twofa = { box: seal(secret), confirmed: false, lastStep: 0, created: new Date().toISOString() };
  save(db);
  const uri = `otpauth://totp/${encodeURIComponent(issuer)}:${encodeURIComponent(label)}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&digits=6&period=30`;
  return { secret, uri, svg: qrSvg(uri) };
}

function checkCode(db, code, now = Date.now()) {
  if (!db.twofa) return false;
  const c = String(code || "").replace(/\s/g, "");
  if (!/^\d{6}$/.test(c)) return false;
  let secret;
  try { secret = unseal(db.twofa.box); } catch { return false; }
  const step = Math.floor(now / 30_000);
  for (const s of [step - 1, step, step + 1]) {
    if (s <= (db.twofa.lastStep || 0)) continue;
    const want = hotp(secret, s);
    if (crypto.timingSafeEqual(Buffer.from(want), Buffer.from(c))) { db.twofa.lastStep = s; return true; }
  }
  return false;
}

export function twofaConfirm(code, now = Date.now()) {
  const db = load();
  if (!db.twofa) throw Object.assign(new Error("請先按「設定 2FA」"), { status: 400 });
  if (!checkCode(db, code, now)) throw Object.assign(new Error("驗證碼不對，看手機上最新的 6 位數再試一次"), { status: 400 });
  db.twofa.confirmed = true;
  db.twofa.login = true;
  save(db, now);
  return { ok: true };
}

export function twofaUsable() {
  const db = load();
  if (!db.twofa?.confirmed) return false;
  const info = {};
  let secret;
  try { secret = unseal(db.twofa.box, info); } catch { return false; }
  if (info.old) { db.twofa.box = seal(secret); save(db); }
  return true;
}

export function twofaUnreadable() {
  const db = load();
  if (!db.twofa) return false;
  try { unseal(db.twofa.box); return false; } catch { return true; }
}

export function twofaCheck(code, now = Date.now()) {
  const db = load();
  if (!db.twofa?.confirmed) return true;
  const ok = checkCode(db, code, now);
  save(db, now);
  return ok;
}

export function twofaReset(code, now = Date.now()) {
  const db = load();
  if (db.twofa?.confirmed && !twofaUnreadable() && !checkCode(db, code, now)) throw Object.assign(new Error("驗證碼不對"), { status: 400 });
  db.twofa = null; db.tokens = {}; db.grants = {}; db.codes = {};
  save(db, now);
  return { ok: true };
}

export const currentIssuer = () => (process.env.PUBLIC_URL || "https://mcp.chase5ws.com").replace(/\/+$/, "");
const boundHere = (rec) => !rec?.issuer || rec.issuer === currentIssuer();

export function protectedResource(base, at = "/mcp") {
  return { resource: `${base}${at}`, authorization_servers: [base], bearer_methods_supported: ["header"], resource_name: "easy-mcp" };
}
export function authServerMetadata(base) {
  return {
    issuer: base,
    authorization_endpoint: `${base}/oauth/authorize`,
    token_endpoint: `${base}/oauth/token`,
    registration_endpoint: `${base}/oauth/register`,
    revocation_endpoint: `${base}/oauth/revoke`,
    response_types_supported: ["code"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    code_challenge_methods_supported: ["S256"],
    token_endpoint_auth_methods_supported: ["none", ...SECRET_METHODS],
    scopes_supported: ["mcp"],
    client_id_metadata_document_supported: true,
    authorization_response_iss_parameter_supported: true,
  };
}

const ALLOWED = ["https://claude.ai/api/mcp/auth_callback", "https://claude.com/api/mcp/auth_callback"];
const callbackOf = (uri) => { try { const u = new URL(uri); return u.hash ? null : u.origin + u.pathname; } catch { return null; } };
export function redirectAllowed(uri, db = load()) {
  let u;
  try { u = new URL(uri); } catch { return false; }
  if (u.hash) return false;
  if (ALLOWED.includes(u.origin + u.pathname)) return true;
  if ((db.allowedRedirects || []).includes(u.origin + u.pathname)) return true;
  if (u.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname)) return true;
  const extra = (process.env.OAUTH_EXTRA_REDIRECTS || "").split(",").map((s) => s.trim()).filter(Boolean);
  return extra.some((p) => uri.startsWith(p));
}

// RFC 8252 §7.3：本機回呼的埠號每次隨機，比對時忽略埠號；其他網址要一字不差
const LOOPBACK = ["127.0.0.1", "[::1]", "localhost"];
const portless = (uri) => {
  let u;
  try { u = new URL(uri); } catch { return null; }
  if (u.protocol !== "http:" || !LOOPBACK.includes(u.hostname) || u.username || u.password || uri.includes("#")) return null;
  return u.hostname + u.pathname + u.search;
};
export function redirectRegistered(uri, registered) {
  if (registered.includes(uri)) return true;
  const p = portless(uri);
  return p !== null && registered.some((r) => portless(r) === p);
}

const SECRET_METHODS = ["client_secret_post", "client_secret_basic"];
const clip = (v, n = 300) => String(v ?? "").slice(0, n);
const asList = (v) => {
  if (Array.isArray(v)) return v.map(String).map((s) => s.trim()).filter(Boolean);
  if (typeof v !== "string" || !v.trim()) return [];
  const t = v.trim();
  if (t.startsWith("[")) { try { const a = JSON.parse(t); if (Array.isArray(a)) return asList(a); } catch {} }
  return t.split(/[\s,]+/).filter(Boolean);
};
function registerInfo(body, meta) {
  const keys = Object.keys(body || {});
  return {
    content_type: clip(meta.contentType || "", 80),
    keys: keys.slice(0, 30).map((k) => clip(k, 40)),
    client_name: clip(body.client_name, 80),
    redirect_uris: asList(body.redirect_uris ?? body.redirect_uri).slice(0, 10).map((u) => clip(u)),
    redirect_uris_type: Array.isArray(body.redirect_uris) ? "array" : typeof body.redirect_uris,
    token_endpoint_auth_method: clip(body.token_endpoint_auth_method, 40),
    grant_types: asList(body.grant_types).slice(0, 10).map((g) => clip(g, 60)),
    response_types: asList(body.response_types).slice(0, 10).map((g) => clip(g, 40)),
    scope: clip(body.scope, 200),
    software_statement: Boolean(body.software_statement),
  };
}
function noteRegister(db, entry, now) {
  db.registerLog = [{ ...entry, at: now }, ...(db.registerLog || [])].slice(0, MAX_BLOCKED);
  if (!entry.ok) console.warn(`[oauth] register rejected: ${JSON.stringify(entry)}`);
}
function noteBlocked(db, uri, name, reason, info, now) {
  const cb = callbackOf(uri);
  if (!cb || !/^https:\/\//.test(cb)) return;
  db.blocked = [{ uri: cb.slice(0, 300), full: clip(uri, 500), name: clip(name, 80), reason, auth: info.token_endpoint_auth_method || "", at: now },
    ...(db.blocked || []).filter((b) => b.uri !== cb)].slice(0, MAX_BLOCKED);
}

export function registerClient(body = {}, now = Date.now(), meta = {}) {
  body = body && typeof body === "object" ? body : {};
  const info = registerInfo(body, meta);
  const db = load();
  const reject = (error, reason) => { noteRegister(db, { ok: false, reason, ...info }, now); save(db, now); return oauthErr(400, error, reason); };
  const uris = [...new Set(asList(body.redirect_uris ?? body.redirect_uri))];
  if (!uris.length) throw reject("invalid_redirect_uri", `redirect_uris is required（收到的欄位：${info.keys.join(", ") || "空的"}；Content-Type：${info.content_type || "沒有"}）`);
  const ok = uris.filter((u) => redirectAllowed(u, db));
  const bad = uris.filter((u) => !redirectAllowed(u, db));
  for (const u of bad) noteBlocked(db, u, body.client_name, ok.length ? "同一次註冊的其他網址已允許，這個先略過" : "redirect_uri 不在允許清單", info, now);
  if (!ok.length) throw reject("invalid_redirect_uri", `redirect_uri not allowed: ${bad[0]} — 到 Chase's mcp工具站「齒輪 → 帳號與登入」按「允許」後再連一次`);
  const ids = Object.keys(db.clients).filter((id) => !db.clients[id].shared);
  if (ids.length >= MAX_CLIENTS) {
    const live = new Set(Object.values(db.grants).map((g) => g.client_id));
    const old = ids.filter((id) => !live.has(id)).sort((a, b) => db.clients[a].created - db.clients[b].created)[0];
    if (!old) throw reject("invalid_client_metadata", "too many clients");
    delete db.clients[old];
  }
  const appType = body.application_type === undefined || body.application_type === "" ? "web" : body.application_type;
  if (appType !== "web" && appType !== "native") throw reject("invalid_client_metadata", "application_type must be web or native");
  const method = SECRET_METHODS.includes(body.token_endpoint_auth_method) ? body.token_endpoint_auth_method : "none";
  const client_id = rand(18);
  const name = String(body.client_name || "MCP client").slice(0, 80);
  const secret = method === "none" ? null : rand(32);
  db.clients[client_id] = { name, redirect_uris: ok, application_type: appType, issuer: currentIssuer(), created: now, ...(secret ? { auth: method, secret_hash: sha(secret) } : {}) };
  noteRegister(db, { ok: true, reason: bad.length ? `略過 ${bad.length} 個不允許的網址` : "", ...info, token_endpoint_auth_method: method }, now);
  save(db, now);
  return { client_id, client_name: name, redirect_uris: ok, client_id_issued_at: Math.floor(now / 1000),
    ...(secret ? { client_secret: secret, client_secret_expires_at: 0 } : {}),
    grant_types: ["authorization_code", "refresh_token"], response_types: ["code"], token_endpoint_auth_method: method, application_type: appType,
    ...(body.scope ? { scope: "mcp" } : {}) };
}

const MAX_KEYS = 200;
const dropGrantsOf = (db, client_id) => {
  for (const [k, g] of Object.entries(db.grants)) if (g.client_id === client_id) delete db.grants[k];
  for (const kind of ["tokens", "codes"]) for (const [k, v] of Object.entries(db[kind])) if (v.client_id === client_id) delete db[kind][k];
};
const keyOf = (db, id) => {
  if (!Object.hasOwn(db.clients, id) || !db.clients[id].shared) throw Object.assign(new Error("找不到這組 Client ID"), { status: 404 });
  return db.clients[id];
};
export function listKeys() {
  const db = load();
  return Object.entries(db.clients).filter(([, c]) => c.shared).map(([client_id, c]) => {
    const grants = Object.values(db.grants).filter((g) => g.client_id === client_id);
    return { client_id, name: c.name, created: c.created, connections: grants.length, last_used: Math.max(0, ...grants.map((g) => g.last_used || 0)) };
  }).sort((a, b) => b.created - a.created);
}
export function createKey(name, now = Date.now()) {
  const label = String(name || "").replace(/\s+/g, " ").trim().slice(0, 60);
  if (!label) throw Object.assign(new Error("請先填名稱，例如要給誰用"), { status: 400 });
  const db = load();
  if (Object.values(db.clients).filter((c) => c.shared).length >= MAX_KEYS) throw Object.assign(new Error(`最多 ${MAX_KEYS} 組，請先刪掉不用的`), { status: 400 });
  const client_id = rand(18), client_secret = rand(32);
  db.clients[client_id] = { name: label, shared: true, redirect_uris: [], application_type: "web", issuer: currentIssuer(), created: now, auth: "client_secret_post", secret_hash: sha(client_secret) };
  save(db, now);
  return { client_id, client_secret, name: label };
}
export function renewKey(id, now = Date.now()) {
  const db = load();
  const c = keyOf(db, id);
  const client_secret = rand(32);
  dropGrantsOf(db, id);
  c.secret_hash = sha(client_secret);
  save(db, now);
  return { client_id: id, client_secret, name: c.name };
}
export function removeKey(id, now = Date.now()) {
  const db = load();
  keyOf(db, id);
  dropGrantsOf(db, id);
  delete db.clients[id];
  save(db, now);
  return { ok: true };
}
function keyCallbackOk(uri) {
  let u;
  try { u = new URL(uri); } catch { return false; }
  if (u.hash || u.username || u.password) return false;
  if (u.protocol === "http:") return LOOPBACK.includes(u.hostname);
  return u.protocol === "https:" || (/^[a-z][a-z0-9+.-]*:\/\/[^/]/i.test(uri) && !["file:", "ftp:", "ws:", "wss:", "blob:", "javascript:", "data:"].includes(u.protocol));
}

const MAX_BLOCKED = 10;
export function listRedirects() {
  const db = load();
  return { allowed: db.allowedRedirects || [], blocked: db.blocked || [], unknown: db.unknown || [], registers: db.registerLog || [] };
}
export function allowRedirect(uri, now = Date.now()) {
  const cb = callbackOf(uri);
  if (!cb || !/^https:\/\/[^/]+\//.test(cb + "/")) throw oauthErr(400, "invalid_request", "只能允許 https:// 開頭的網址");
  const db = load();
  if (!db.allowedRedirects.includes(cb)) db.allowedRedirects.push(cb);
  db.blocked = (db.blocked || []).filter((b) => b.uri !== cb);
  save(db, now);
  return listRedirects();
}
export function disallowRedirect(uri, now = Date.now()) {
  const db = load();
  db.allowedRedirects = (db.allowedRedirects || []).filter((x) => x !== uri);
  db.blocked = (db.blocked || []).filter((b) => b.uri !== uri);
  save(db, now);
  return listRedirects();
}

const isUrlId = (id) => /^https:\/\/[^\s]+$/.test(String(id || ""));
export async function prepareClient(q, now = Date.now(), fetcher = null, { lookup } = {}) {
  const id = String(q.client_id || "");
  const db = load();
  const known = db.clients[id];
  if (known && (!known.cimd || now - known.fetched < 60 * 60_000)) return;
  if (!isUrlId(id)) {
    db.unknown = [{ client_id: id.slice(0, 120), redirect_uri: String(q.redirect_uri || "").slice(0, 300), at: now }, ...(db.unknown || []).filter((u) => u.client_id !== id.slice(0, 120))].slice(0, MAX_BLOCKED);
    save(db, now);
    return;
  }
  let u;
  try { u = new URL(id); } catch { throw oauthErr(400, "invalid_client", "client_id 網址格式不對"); }
  try { assertPublicHostname(u.hostname); } catch { throw oauthErr(400, "invalid_client", "client_id 網址不能是內部網址"); }
  let doc;
  try {
    let res;
    if (fetcher) {
      if (lookup) await resolvePublicHost(u.hostname, { lookup });
      res = await fetcher(id, { headers: { accept: "application/json" }, redirect: "error", signal: AbortSignal.timeout(5000) });
    } else {
      res = await safeFetch(id, { headers: { accept: "application/json" }, redirect: "error", timeoutMs: 5000, maxBytes: 64 * 1024, ...(lookup ? { lookup } : {}) });
    }
    const text = await res.text();
    if (!res.ok || text.length > 64 * 1024) throw new Error(String(res.status));
    doc = JSON.parse(text);
  } catch (e) {
    if (e?.code === "SSRF_BLOCKED") throw oauthErr(400, "invalid_client", "client_id 網址不能是內部網址");
    throw oauthErr(400, "invalid_client", `讀不到這個 App 的說明（${id}）`);
  }
  if (!doc || doc.client_id !== id || !Array.isArray(doc.redirect_uris) || !doc.redirect_uris.length) throw oauthErr(400, "invalid_client", "這個 App 的說明格式不對（client_id / redirect_uris）");
  db.clients[id] = { name: String(doc.client_name || u.hostname).slice(0, 80), redirect_uris: doc.redirect_uris.map(String).slice(0, 10), created: known?.created || now, cimd: true, fetched: now, issuer: currentIssuer() };
  save(db, now);
}

export function checkAuthorize(q) {
  const db = load();
  const client = db.clients[q.client_id];
  if (client && !boundHere(client)) throw oauthErr(400, "invalid_client", "這個 App 的註冊屬於別的 issuer，請重新新增連接器");
  if (!client) throw oauthErr(400, "invalid_client", "這個 App 還沒註冊（client_id 不認得）。Claude：重新新增連接器；其他 AI：到 Chase's mcp工具站「齒輪 → 帳號與登入」看「不認得的連線」，把內容告訴管理者。");
  if (client.cimd && q.redirect_uri && !redirectAllowed(q.redirect_uri, db)) {
    if (callbackOf(q.redirect_uri)) { noteBlocked(db, q.redirect_uri, client.name, "App 說明裡的 redirect_uri 不在允許清單", {}, Date.now()); save(db); }
    throw oauthErr(400, "invalid_request", `「${client.name}」第一次連線，要先允許：到 Chase's mcp工具站「齒輪 → 帳號與登入」按「允許」，再回去重新連一次。`);
  }
  if (!q.redirect_uri || !(client.shared ? keyCallbackOk(q.redirect_uri) : redirectRegistered(q.redirect_uri, client.redirect_uris))) throw oauthErr(400, "invalid_request", "redirect_uri 跟註冊時的不一樣");
  const back = (error, description) => Object.assign(oauthErr(400, error, description), { redirect: q.redirect_uri, state: q.state });
  if (q.response_type !== "code") throw back("unsupported_response_type", "only code");
  if (!q.code_challenge || (q.code_challenge_method || "plain") !== "S256") throw back("invalid_request", "PKCE S256 is required");
  return { client_id: q.client_id, client_name: client.name, guest: Boolean(client.shared), redirect_uri: q.redirect_uri, state: q.state || "", code_challenge: q.code_challenge,
    scope: q.scope || "mcp", resource: q.resource || "" };
}

export const tooManyFailures = tooManyFails;
const noteFailure = noteFail;

const same = (a, b) => crypto.timingSafeEqual(Buffer.from(sha(a)), Buffer.from(sha(b)));

export function approve(form, { user, pass, ip = "?", now = Date.now() }) {
  const req = checkAuthorize(form);
  if (req.guest) return issueCode(req, now);
  if (tooManyFailures(ip, now)) throw Object.assign(new Error("錯太多次了，15 分鐘後再試"), { status: 429, req });
  try {
    const db = load();
    const okUser = Boolean(user && pass) && same(form.username || "", user) & same(form.password || "", pass);
    if (!okUser) { noteFailure(ip, now); save(db, now); throw Object.assign(new Error("帳號或密碼不對"), { status: 401, req }); }
    if (loginTwofaOn() && !twofaCheck(form.code, now)) { noteFailure(ip, now); throw Object.assign(new Error("驗證碼不對，看手機上最新的 6 位數再試一次"), { status: 401, req }); }
    return issueCode(req, now, load());
  } catch (e) {
    if (e.store) e.req = req;
    throw e;
  }
}

export function issueCode(req, now = Date.now(), db = load()) {
  const code = rand(32);
  db.codes[sha(code)] = { client_id: req.client_id, redirect_uri: req.redirect_uri, challenge: req.code_challenge, scope: req.scope, resource: req.resource, issuer: currentIssuer(), exp: now + CODE_TTL };
  save(db, now);
  const u = new URL(req.redirect_uri);
  u.searchParams.set("code", code);
  u.searchParams.set("iss", currentIssuer());
  if (req.state) u.searchParams.set("state", req.state);
  return u.href;
}

const grantName = (client, uri) => (client?.shared ? `${client.name} · ${new URL(uri).hostname}` : client?.name || "?");

function issue(db, grantId, client_id, scope, now) {
  const access = rand(32), refresh = rand(32);
  db.tokens[sha(access)] = { type: "access", grant: grantId, client_id, exp: now + ACCESS_TTL };
  db.tokens[sha(refresh)] = { type: "refresh", grant: grantId, client_id, exp: REFRESH_TTL };
  db.grants[grantId].last_used = now;
  return { access_token: access, token_type: "Bearer", expires_in: ACCESS_TTL / 1000, refresh_token: refresh, scope };
}

function basicAuth(header) {
  const m = /^Basic\s+(\S+)$/i.exec(String(header || ""));
  if (!m) return null;
  const raw = Buffer.from(m[1], "base64").toString("utf8");
  const i = raw.indexOf(":");
  if (i < 0) return null;
  const dec = (x) => { try { return decodeURIComponent(x.replace(/\+/g, " ")); } catch { return x; } };
  return { id: dec(raw.slice(0, i)), secret: dec(raw.slice(i + 1)) };
}
function checkClientSecret(db, client_id, secret) {
  const c = db.clients[client_id];
  if (!c?.secret_hash) return;
  if (!secret || !crypto.timingSafeEqual(Buffer.from(sha(secret)), Buffer.from(c.secret_hash))) throw oauthErr(401, "invalid_client", "client authentication failed");
}

export function token(body = {}, now = Date.now(), { authorization } = {}) {
  const db = load();
  const basic = basicAuth(authorization);
  if (basic) {
    if (body.client_id && body.client_id !== basic.id) throw oauthErr(401, "invalid_client", "client_id mismatch");
    body = { ...body, client_id: basic.id };
  }
  const secret = basic ? basic.secret : body.client_secret;
  if (body.grant_type === "authorization_code") {
    const key = sha(body.code || "");
    const c = db.codes[key];
    delete db.codes[key];
    if (!c || c.exp < now) { save(db, now); throw oauthErr(400, "invalid_grant", "code is invalid or expired"); }
    if (c.client_id !== body.client_id || c.redirect_uri !== body.redirect_uri) { save(db, now); throw oauthErr(400, "invalid_grant", "client or redirect_uri mismatch"); }
    try { checkClientSecret(db, c.client_id, secret); } catch (e) { save(db, now); throw e; }
    const verifier = String(body.code_verifier || "");
    if (!verifier || crypto.createHash("sha256").update(verifier).digest("base64url") !== c.challenge) { save(db, now); throw oauthErr(400, "invalid_grant", "PKCE check failed"); }
    if (!boundHere(c)) { save(db, now); throw oauthErr(400, "invalid_grant", "code was issued by a different issuer"); }
    const grantId = rand(12);
    db.grants[grantId] = { issuer: currentIssuer(), client_id: c.client_id, client_name: grantName(db.clients[c.client_id], c.redirect_uri), created: now, last_used: now };
    const r = issue(db, grantId, c.client_id, c.scope, now);
    save(db, now);
    return r;
  }
  if (body.grant_type === "refresh_token") {
    const key = sha(body.refresh_token || "");
    const t = db.tokens[key];
    const bad = () => oauthErr(400, "invalid_grant", "refresh token is invalid or expired");
    if (!t || (t.type !== "refresh" && t.type !== "refresh_used") || expired(t, now) || !db.grants[t.grant] || !boundHere(db.grants[t.grant]) || (body.client_id && body.client_id !== t.client_id)) throw bad();
    checkClientSecret(db, t.client_id, secret);
    if (t.type === "refresh_used") {
      if (now - t.used > REFRESH_GRACE) {
        console.error(`refresh token reused after ${REFRESH_GRACE / 1000}s: grant ${t.grant} (${db.grants[t.grant].client_name}) revoked`);
        removeGrant(t.grant, db);
        throw bad();
      }
    }
    const first = t.type === "refresh_used";
    const keep = new Set(first ? t.access || [] : []);
    for (const [k, v] of Object.entries(db.tokens)) if (v.grant === t.grant && v.type === "access" && !keep.has(k)) delete db.tokens[k];
    const r = issue(db, t.grant, t.client_id, "mcp", now);
    keep.add(sha(r.access_token));
    db.tokens[key] = { ...t, type: "refresh_used", used: first ? t.used : now, exp: first ? t.exp : now + USED_TTL, next: sha(r.refresh_token), access: [...keep] };
    save(db, now);
    return r;
  }
  throw oauthErr(400, "unsupported_grant_type", "use authorization_code or refresh_token");
}

export function revokeToken(tok) {
  const db = load();
  const t = db.tokens[sha(tok || "")];
  if (t) removeGrant(t.grant, db);
  return { ok: true };
}

export function accessAllowed(tok, now = Date.now()) {
  if (!tok) return false;
  let db;
  try { db = loadCached(); } catch { return false; }
  const t = db.tokens[sha(tok)];
  if (!t || t.type !== "access" || t.exp < now || !db.grants[t.grant] || !boundHere(db.grants[t.grant])) return false;
  if (now - (db.grants[t.grant].last_used || 0) > 60_000) {
    try {
      const fresh = load();
      if (!fresh.grants[t.grant]) return false;
      fresh.grants[t.grant].last_used = now;
      save(fresh, now);
    } catch { return false; }
  }
  return true;
}

export const bearerOf = (header) => /^Bearer\s+(.+)$/i.exec(String(header || ""))?.[1]?.trim() || "";
export function isGuest(tok) {
  const db = loadCached();
  return Boolean(db.clients[db.tokens[sha(tok || "")]?.client_id]?.shared);
}
export const ownerBearer = (header, now = Date.now()) => { const tok = bearerOf(header); return accessAllowed(tok, now) && !isGuest(tok); };

export function listGrants() {
  return Object.entries(load().grants).map(([id, g]) => ({ id, client: g.client_name, created: g.created, last_used: g.last_used }))
    .sort((a, b) => b.last_used - a.last_used);
}
export function removeGrant(id, db = load()) {
  if (!db.grants[id]) throw Object.assign(new Error("找不到"), { status: 404 });
  delete db.grants[id];
  for (const [k, v] of Object.entries(db.tokens)) if (v.grant === id) delete db.tokens[k];
  save(db);
  return { ok: true };
}

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export function signInPage(req, { error = "" } = {}) {
  const guest = Boolean(req.guest);
  const hidden = ["client_id", "redirect_uri", "state", "code_challenge", "scope", "resource"]
    .map((k) => `<input type="hidden" name="${k}" value="${esc(req[k] || "")}">`).join("")
    + '<input type="hidden" name="response_type" value="code"><input type="hidden" name="code_challenge_method" value="S256">';
  return `<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>登入 Chase's mcp工具站</title><link rel="icon" type="image/svg+xml" href="/favicon.svg?v=20261214a"><link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png?v=20261214a"><link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png?v=20261214a"><link rel="icon" href="/favicon.ico?v=20261214a" sizes="48x48"><link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png?v=20261214a"><link rel="manifest" href="/site.webmanifest?v=20261214a">
<style>
:root{color-scheme:light;--bg:#eef3fc;--panel:#ffffff;--ink:#202124;--muted:#5f6368;--line:#dadce0;--accent:#1a73e8;--accent-ink:#ffffff;--bad:#d93025}
body{margin:0;min-height:100vh;display:grid;place-items:center;background:var(--bg);color:var(--ink);font:15px/1.55 Roboto,"Google Sans",system-ui,-apple-system,"PingFang TC","Noto Sans TC",sans-serif}
form{width:min(360px,calc(100vw - 32px));box-sizing:border-box;background:var(--panel);border:1px solid var(--line);border-top:10px solid var(--accent);border-radius:8px;padding:22px}
h1{font-size:18px;margin:0 0 4px}p{color:var(--muted);font-size:13px;margin:0 0 14px}
label{display:block;font-size:13px;color:var(--muted);margin:12px 0 4px}
input[type=text],input[type=password]{width:100%;box-sizing:border-box;padding:9px 10px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--ink);font:inherit}
button{margin-top:18px;width:100%;padding:10px;border:0;border-radius:8px;background:var(--accent);color:var(--accent-ink);font:inherit;font-weight:600;cursor:pointer}
.err{color:var(--bad);font-size:13px;margin:10px 0 0}
</style></head><body>
<form method="post" action="/oauth/authorize" autocomplete="on">
${guest ? `<h1>連接 Chase 的 AI skill</h1><p>Connect to Chase's shared AI skills</p>
<p>你的 AI 只能讀取分享的 skill，不需要帳號密碼。<br>按下後會回到：<b>${esc(new URL(req.redirect_uri).host)}</b></p>` : `<h1>允許「${esc(req.client_name)}」使用 Chase's mcp工具站？</h1>
<p>它將能使用這個站的 skill。之後可以在首頁撤銷。</p>`}
${hidden}
${guest ? '<button type="submit">連接 Connect</button></form></body></html>' : ""}${guest ? "" : `<label for="username">帳號</label><input type="text" id="username" name="username" autocomplete="username" required autofocus>
<label for="password">密碼</label><input type="password" id="password" name="password" autocomplete="current-password" required>
${loginTwofaOn() ? '<label for="code">2FA 驗證碼（手機驗證器 App 上的 6 位數）</label><input type="text" id="code" name="code" inputmode="numeric" pattern="[0-9 ]{6,7}" autocomplete="one-time-code" required>' : ""}
${turnstileWidget()}
${error ? `<p class="err">${esc(error)}</p>` : ""}
<button type="submit">登入並允許</button>
</form></body></html>`}`;
}
