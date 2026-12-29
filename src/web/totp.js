import crypto from "node:crypto";
import fs from "node:fs";
import { markSeen, readJsonGuarded, writeJsonAtomic } from "../lib/fs.js";
import os from "node:os";
import path from "node:path";
import { storedSecret } from "./session.js";

export const totpFile = () => process.env.TOTP_FILE
  || path.join(process.env.EASY_MCP_HOME || path.join(os.homedir(), ".easy-mcp"), "totp.json");

const bad = (msg) => Object.assign(new Error(msg), { status: 400 });

const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export function base32Decode(s) {
  const clean = String(s).toUpperCase().replace(/[\s=-]/g, "");
  if (!clean || /[^A-Z2-7]/.test(clean)) throw bad("金鑰不是 Base32（只能有 A–Z 和 2–7）");
  let bits = 0, value = 0;
  const out = [];
  for (const ch of clean) {
    value = (value << 5) | B32.indexOf(ch); bits += 5;
    if (bits >= 8) { out.push((value >>> (bits - 8)) & 255); bits -= 8; }
  }
  return Buffer.from(out);
}

export function hotp(secret, counter, { digits = 6, algorithm = "SHA1" } = {}) {
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(counter));
  const h = crypto.createHmac(algorithm.toLowerCase().replace("-", ""), base32Decode(secret)).update(buf).digest();
  const o = h[h.length - 1] & 15;
  const n = ((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
  return String(n % 10 ** digits).padStart(digits, "0");
}

export function base32Encode(buf) {
  let bits = 0, value = 0, out = "";
  for (const b of buf) {
    value = (value << 8) | b; bits += 8;
    while (bits >= 5) { out += B32[(value >>> (bits - 5)) & 31]; bits -= 5; }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}

function protoFields(buf) {
  const out = [];
  let i = 0;
  const varint = () => {
    let n = 0, mul = 1, b;
    do { if (i >= buf.length) throw bad("匯出資料不完整"); b = buf[i++]; n += (b & 127) * mul; mul *= 128; } while (b & 128);
    return n;
  };
  while (i < buf.length) {
    const key = varint(), field = Math.floor(key / 8), wire = key % 8;
    if (wire === 0) out.push({ field, value: varint() });
    else if (wire === 2) { const len = varint(); if (i + len > buf.length) throw bad("匯出資料不完整"); out.push({ field, bytes: buf.subarray(i, i + len) }); i += len; }
    else if (wire === 1) i += 8;
    else if (wire === 5) i += 4;
    else throw bad("匯出資料格式不對");
  }
  return out;
}

const MIGRATION_ALGO = { 0: "SHA1", 1: "SHA1", 2: "SHA256", 3: "SHA512" };

export function parseMigration(input) {
  const m = /[?&]data=([^&#]+)/.exec(String(input || "").trim());
  if (!/^otpauth-migration:\/\//i.test(String(input || "").trim()) || !m) throw bad("不是 Google Authenticator 的匯出網址");
  let raw;
  try { raw = decodeURIComponent(m[1]); } catch { raw = m[1]; }
  const data = Buffer.from(raw.replace(/ /g, "+").replace(/-/g, "+").replace(/_/g, "/"), "base64");
  const entries = [], skipped = [], batch = {};
  for (const f of protoFields(data)) {
    if (f.field === 3) batch.size = f.value;
    else if (f.field === 4) batch.index = f.value;
    if (f.field !== 1 || !f.bytes) continue;
    const p = { secret: null, name: "", issuer: "", algorithm: 1, digits: 1, type: 2 };
    for (const g of protoFields(f.bytes)) {
      if (g.field === 1) p.secret = g.bytes;
      else if (g.field === 2) p.name = g.bytes.toString("utf8");
      else if (g.field === 3) p.issuer = g.bytes.toString("utf8");
      else if (g.field === 4) p.algorithm = g.value;
      else if (g.field === 5) p.digits = g.value;
      else if (g.field === 6) p.type = g.value;
    }
    let account = p.name, issuer = p.issuer;
    if (!issuer && account.includes(":")) [issuer, account] = account.split(/:(.*)/s);
    else if (issuer && account.startsWith(`${issuer}:`)) account = account.slice(issuer.length + 1);
    const label = [issuer, account].map((x) => x.trim()).filter(Boolean).join(" · ") || "未命名";
    if (p.type === 1) { skipped.push({ name: label, reason: "HOTP（計數型）不支援" }); continue; }
    if (!p.secret?.length || !MIGRATION_ALGO[p.algorithm]) { skipped.push({ name: label, reason: "資料不完整或演算法不支援" }); continue; }
    entries.push({ secret: base32Encode(p.secret), issuer: issuer.trim(), account: account.trim(), digits: p.digits === 2 ? 8 : 6,
      period: 30, algorithm: MIGRATION_ALGO[p.algorithm], name: label.slice(0, 80) });
  }
  if (!entries.length && !skipped.length) throw bad("匯出網址裡沒有帳號");
  return { entries, skipped, batch };
}

export function totp(entry, now = Date.now()) {
  const period = entry.period || 30;
  const t = Math.floor(now / 1000);
  return { code: hotp(entry.secret, Math.floor(t / period), entry), period, remaining: period - (t % period) };
}

export function parseOtp(input, name = "") {
  const s = String(input || "").trim();
  if (!s) throw bad("請貼上 otpauth:// 網址或金鑰");
  let entry;
  if (/^otpauth:\/\//i.test(s)) {
    let u;
    try { u = new URL(s); } catch { throw bad("otpauth 網址格式不對"); }
    if (u.host.toLowerCase() !== "totp") throw bad("只支援 totp（以時間產生的驗證碼）");
    const label = decodeURIComponent(u.pathname.replace(/^\//, ""));
    const q = u.searchParams;
    const [li, la] = label.includes(":") ? label.split(/:(.*)/s) : ["", label];
    entry = {
      secret: q.get("secret") || "", issuer: (q.get("issuer") || li || "").trim(), account: (la || "").trim(),
      digits: Number(q.get("digits")) || 6, period: Number(q.get("period")) || 30, algorithm: (q.get("algorithm") || "SHA1").toUpperCase(),
    };
  } else {
    entry = { secret: s, issuer: "", account: "", digits: 6, period: 30, algorithm: "SHA1" };
  }
  entry.secret = entry.secret.toUpperCase().replace(/[\s=-]/g, "");
  if (![6, 7, 8].includes(entry.digits)) throw bad("digits 只能是 6–8");
  if (!["SHA1", "SHA256", "SHA512"].includes(entry.algorithm)) throw bad("algorithm 只能是 SHA1 / SHA256 / SHA512");
  if (entry.period < 10 || entry.period > 300) throw bad("period 不合理");
  hotp(entry.secret, 0, entry);
  entry.name = String(name || "").trim().slice(0, 80) || [entry.issuer, entry.account].filter(Boolean).join(" · ") || "未命名";
  return entry;
}

const keyTexts = () => [...new Set([storedSecret(), process.env.TOTP_KEY, process.env.WEB_PASSWORD].filter(Boolean))];

function load() {
  const raw = readJsonGuarded(totpFile(), null, { validate: (v) => v && typeof v === "object" });
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  if (raw?.enc) {
    const [salt, iv, tag, data] = ["salt", "iv", "tag", "data"].map((k) => Buffer.from(raw[k], "base64"));
    for (const [i, key] of keyTexts().entries()) {
      try {
        const d = crypto.createDecipheriv("aes-256-gcm", crypto.scryptSync(key, salt, 32), iv);
        d.setAuthTag(tag);
        const list = JSON.parse(Buffer.concat([d.update(data), d.final()]).toString("utf8"));
        if (i > 0) save(list);
        return list;
      } catch {}
    }
    throw new Error("2FA 資料解不開：這份是用舊金鑰加密的。Railway 加 TOTP_KEY = 以前的 WEB_PASSWORD，打開一次 2FA 頁面就會自動換成新金鑰，之後可以刪掉 TOTP_KEY");
  }
  return [];
}

function save(list) {
  const file = totpFile();
  const salt = crypto.randomBytes(16), iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", crypto.scryptSync(storedSecret(), salt, 32), iv);
  const data = Buffer.concat([c.update(JSON.stringify(list)), c.final()]);
  const body = { enc: "aes-256-gcm", salt: salt.toString("base64"), iv: iv.toString("base64"), tag: c.getAuthTag().toString("base64"), data: data.toString("base64") };
  writeJsonAtomic(file, body, { pretty: 2 });
  markSeen(file);
}

const view = (e, now) => ({ id: e.id, name: e.name, issuer: e.issuer, account: e.account, group: e.group || "", hidden: Boolean(e.hidden), digits: e.digits, ...totp(e, now) });

const FREE_MAIL = /@(gmail|googlemail|yahoo|ymail|outlook|hotmail|live|msn|icloud|me|proton|protonmail|pm|qq|163|126|aol|gmx)\./i;
export const GROUP_RULES = [
  ["加密貨幣", /binance|bybit|bitget|^bg帳號|bitfinex|bitunix|coinex|flipster|pionex|派網|hashkey|tapbit|gemini|okx|kucoin|gate\.io|mexc|htx|huobi|kraken|coinbase|crypto\.com|bitopro|bingx|safe\{?wallet|metamask|ledger|trezor/i],
  ["社群", /discord|twitter|^x$|x\.com|telegram|facebook|instagram|threads|reddit|linkedin|tiktok/i],
  ["遊戲", /userjoy|ffxiv|steam|epic games|playstation|xbox|nintendo|mahjong|battle\.net|blizzard|riot|garena|ubisoft|ea\b/i],
  ["開發與工作", /github|gitlab|bitbucket|nvidia|appen|aws|amazon web|cloudflare|vercel|railway|heroku|digitalocean|azure|npm|docker|openai|anthropic|figma|notion|slack|atlassian|jira/i],
  ["信箱與帳號", /google|gmail|yahoo|microsoft|outlook|apple|icloud|proton/i],
  ["工具", /surfshark|nordvpn|expressvpn|1password|bitwarden|lastpass|dropbox|adobe|canva/i],
];
export const GROUP_ORDER = ["工作", ...GROUP_RULES.map(([g]) => g)];

export function guessGroup(e) {
  const account = String(e.account || "") + " " + String(e.name || "");
  const domain = /@([\w.-]+\.[a-z]{2,})/i.exec(account);
  if (domain && !FREE_MAIL.test(domain[0])) return "工作";
  const head = String(e.issuer || "").trim() || String(e.name || "");
  for (const [g, re] of GROUP_RULES) if (re.test(head)) return g;
  const all = [e.issuer, e.account, e.name].join(" ").replace(/[\w.+-]+@[\w.-]+/g, " ");
  for (const [g, re] of GROUP_RULES) if (re.test(all)) return g;
  return "";
}

export function autoGroup({ all = false } = {}) {
  const list = load();
  const before = [...new Set(list.map((e) => e.group).filter(Boolean))];
  let changed = 0;
  for (const e of list) {
    if (e.group && !all) continue;
    const g = guessGroup(e);
    if (g && g !== e.group) { e.group = g; changed++; }
  }
  const rank = (g) => { if (!g) return Infinity; const i = before.indexOf(g); if (i >= 0) return i; const j = GROUP_ORDER.indexOf(g); return 1000 + (j >= 0 ? j : 500); };
  const sorted = [...list].sort((a, b) => rank(a.group) - rank(b.group) || (rank(a.group) >= 1500 ? String(a.group).localeCompare(String(b.group)) : 0));
  const moved = sorted.some((e, i) => e !== list[i]);
  if (changed || moved) save(sorted);
  return { changed, left: list.filter((e) => !e.group).length };
}

export function reorderCodes(items = []) {
  const list = load(), byId = new Map(list.map((e) => [e.id, e])), next = [], used = new Set();
  for (const it of Array.isArray(items) ? items : []) {
    const e = byId.get(it?.id);
    if (!e || used.has(e.id)) continue;
    if (it.group !== undefined) e.group = String(it.group || "").trim().slice(0, 40);
    used.add(e.id); next.push(e);
  }
  save([...next, ...list.filter((e) => !used.has(e.id))]);
  return listCodes();
}

export function listCodes(now = Date.now()) {
  return { encrypted: true, items: load().map((e) => view(e, now)) };
}

export function addCode({ url, name }) {
  const parsed = parseOtp(url, name);
  const entry = { id: crypto.randomUUID(), ...parsed, group: guessGroup(parsed), added: new Date().toISOString() };
  const list = load();
  if (list.some((e) => e.secret === entry.secret)) throw bad("這組 2FA 已經存過了");
  list.push(entry);
  save(list);
  return view(entry, Date.now());
}

export function addCodes({ url, name }) {
  const text = String(url || "").trim();
  if (!/^otpauth-migration:/i.test(text)) return { added: [addCode({ url: text, name })], skipped: [], batch: {} };
  const { entries, skipped, batch } = parseMigration(text);
  const list = load(), added = [], now = Date.now();
  for (const e of entries) {
    if (list.some((x) => x.secret === e.secret)) { skipped.push({ name: e.name, reason: "已經存過了" }); continue; }
    const entry = { id: crypto.randomUUID(), ...e, group: guessGroup(e), added: new Date(now).toISOString() };
    list.push(entry); added.push(entry);
  }
  if (added.length) save(list);
  return { added: added.map((e) => view(e, now)), skipped, batch };
}

export function exportCodes() {
  const items = load().map((e) => {
    const label = [e.issuer, e.account].filter(Boolean).map(encodeURIComponent).join(":") || encodeURIComponent(e.name);
    const q = new URLSearchParams({ secret: e.secret, algorithm: e.algorithm || "SHA1", digits: String(e.digits || 6), period: String(e.period || 30) });
    if (e.issuer) q.set("issuer", e.issuer);
    return { name: e.name, group: e.group || "", hidden: Boolean(e.hidden), url: `otpauth://totp/${label}?${q}` };
  });
  return { format: "easy-2fa-export", version: 1, exported: new Date().toISOString(), items };
}

export function importCodes(doc) {
  const items = Array.isArray(doc?.items) ? doc.items : [];
  if (doc?.format !== "easy-2fa-export" || !items.length) throw bad("這不是 2FA 匯出檔");
  const list = load(), added = [], skipped = [], now = new Date().toISOString();
  for (const it of items) {
    try {
      const parsed = parseOtp(it?.url, it?.name);
      if (list.some((x) => x.secret === parsed.secret)) { skipped.push({ name: parsed.name, reason: "已經存過了" }); continue; }
      const entry = { id: crypto.randomUUID(), ...parsed, group: String(it.group || "").trim().slice(0, 40) || guessGroup(parsed), added: now };
      if (it.hidden) entry.hidden = true;
      list.push(entry); added.push(entry);
    } catch (e) { skipped.push({ name: String(it?.name || "").slice(0, 80) || "?", reason: e.message }); }
  }
  if (added.length) save(list);
  return { added: added.length, skipped };
}

export function updateCode(id, { name, group, hidden } = {}) {
  const list = load();
  const e = list.find((x) => x.id === id);
  if (!e) throw Object.assign(new Error("找不到"), { status: 404 });
  if (name !== undefined) e.name = String(name || "").trim().slice(0, 80) || e.name;
  if (group !== undefined) e.group = String(group || "").trim().slice(0, 40);
  if (hidden !== undefined) { if (hidden) e.hidden = true; else delete e.hidden; }
  save(list);
  return view(e, Date.now());
}
export const renameCode = (id, name) => updateCode(id, { name });

export function removeCode(id) {
  const list = load();
  const next = list.filter((x) => x.id !== id);
  if (next.length === list.length) throw Object.assign(new Error("找不到"), { status: 404 });
  save(next);
  return { ok: true };
}
