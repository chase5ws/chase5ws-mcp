import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export function storedSecret(env = process.env) {
  const file = path.join(env.EASY_MCP_HOME || path.join(os.homedir(), ".easy-mcp"), "web-secret");
  let secret = "";
  try { secret = fs.readFileSync(file, "utf8").trim(); } catch {}
  if (secret.length < 32) {
    secret = crypto.randomBytes(32).toString("base64url");
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, secret, { mode: 0o600 });
  }
  return secret;
}

export const COOKIE = "easy_session";
export const SESSION_DAYS = 30;
const MAX_FAILS = 5, LOCK_MS = 15 * 60_000;

const key = (user, pass, env = process.env) => crypto.createHash("sha256").update(`${env.SESSION_SECRET || "easy-web-session"}\0${user || ""}\0${pass || ""}`).digest();
const sign = (exp, user, pass) => crypto.createHmac("sha256", key(user, pass)).update(String(exp)).digest("base64url");

export function makeSession(user, pass, now = Date.now()) {
  const exp = now + SESSION_DAYS * 86_400_000;
  return `${exp}.${sign(exp, user, pass)}`;
}

export function checkSession(value, user, pass, now = Date.now()) {
  const m = /^(\d{10,16})\.([\w-]{20,})$/.exec(String(value || ""));
  if (!m || Number(m[1]) < now) return false;
  const want = Buffer.from(sign(m[1], user, pass)), got = Buffer.from(m[2]);
  return want.length === got.length && crypto.timingSafeEqual(want, got);
}

export function cookieValue(header, name = COOKIE) {
  for (const part of String(header || "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return "";
}

export function sessionCookie(value, { secure = true, clear = false } = {}) {
  return [`${COOKIE}=${clear ? "" : encodeURIComponent(value)}`, "Path=/", "HttpOnly", "SameSite=Lax", secure ? "Secure" : "", `Max-Age=${clear ? 0 : SESSION_DAYS * 86400}`].filter(Boolean).join("; ");
}

const fails = new Map();
export function tooManyFails(ip, now = Date.now()) {
  const f = fails.get(ip);
  return Boolean(f && f.count >= MAX_FAILS && now - f.at < LOCK_MS);
}
const MAX_TRACKED = 10_000;
export const trackedFails = () => fails.size;
export function noteFail(ip, now = Date.now()) {
  const f = fails.get(ip);
  if (!f && fails.size >= MAX_TRACKED) {
    for (const [k, v] of fails) if (now - v.at >= LOCK_MS) fails.delete(k);
    while (fails.size >= MAX_TRACKED) fails.delete(fails.keys().next().value);
  }
  fails.set(ip, f && now - f.at < LOCK_MS ? { count: f.count + 1, at: now } : { count: 1, at: now });
}
export const clearFails = (ip) => fails.delete(ip);

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export function loginPage({ error = "", next = "/", extra = "", twofa = false } = {}) {
  return `<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>登入 Chase's mcp工具站</title><link rel="icon" type="image/svg+xml" href="/favicon.svg?v=20261214a"><link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png?v=20261214a"><link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png?v=20261214a"><link rel="icon" href="/favicon.ico?v=20261214a" sizes="48x48"><link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png?v=20261214a"><link rel="manifest" href="/site.webmanifest?v=20261214a">
<style>
:root{color-scheme:light;--bg:#eef3fc;--panel:#ffffff;--ink:#202124;--muted:#5f6368;--line:#dadce0;--accent:#1a73e8;--accent-ink:#ffffff;--bad:#d93025}
body{margin:0;min-height:100vh;display:grid;place-items:center;background:var(--bg);color:var(--ink);font:15px/1.55 Roboto,"Google Sans",system-ui,-apple-system,"PingFang TC","Noto Sans TC",sans-serif}
form{width:min(360px,calc(100vw - 32px));box-sizing:border-box;background:var(--panel);border:1px solid var(--line);border-top:10px solid var(--accent);border-radius:8px;padding:24px}
h1{font-size:19px;margin:0 0 4px}p{color:var(--muted);font-size:13px;margin:0 0 16px}
label{display:block;font-size:13px;color:var(--muted);margin:12px 0 4px}
input{width:100%;box-sizing:border-box;padding:10px 11px;border:1px solid var(--line);border-radius:9px;background:var(--bg);color:var(--ink);font:inherit}
input:focus{outline:2px solid var(--accent);outline-offset:1px}
button{margin-top:18px;width:100%;padding:11px;border:0;border-radius:9px;background:var(--accent);color:var(--accent-ink);font:inherit;font-weight:600;cursor:pointer}
.err{color:var(--bad);font-size:13px;margin:12px 0 0}
</style></head><body>
<form method="post" action="/login" autocomplete="on">
<h1>Chase's mcp工具站</h1>
<p>登入後 ${SESSION_DAYS} 天內不用再登入。</p>
<input type="hidden" name="next" value="${esc(next)}">
<label for="username">帳號</label><input id="username" name="username" autocomplete="username" required autofocus>
<label for="password">密碼</label><input type="password" id="password" name="password" autocomplete="current-password" required>
${twofa ? '<label for="code">2FA 驗證碼（手機驗證器 App 上的 6 位數）</label><input id="code" name="code" inputmode="numeric" pattern="[0-9 ]{6,7}" autocomplete="one-time-code" required>' : ""}
${extra}
${error ? `<p class="err">${esc(error)}</p>` : ""}
<button type="submit">登入</button>
</form></body></html>`;
}
