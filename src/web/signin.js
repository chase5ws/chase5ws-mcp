import crypto from "node:crypto";
import * as passkey from "./passkey.js";
import { turnstileSiteKey } from "./turnstile.js";

export const FLOW_COOKIE = "easy_flow";
const FLOW_TTL = 10 * 60_000;
const flows = new Map();

const env = () => process.env;
// Discord + Passkey 登入已停用（MCP 站改用 WEB_USER/WEB_PASSWORD）；程式碼保留給 myself 站參考，設 LEGACY_DISCORD_LOGIN=1 才會啟用。
export const discordOn = () => env().LEGACY_DISCORD_LOGIN === "1" && Boolean(env().DISCORD_CLIENT_ID && env().DISCORD_CLIENT_SECRET && env().DISCORD_USER_ID);
const allowedIds = () => String(env().DISCORD_USER_ID || "").split(/[\s,]+/).filter(Boolean);
const err = (msg, status = 400) => Object.assign(new Error(msg), { status });

function sweep(now) { for (const [k, v] of flows) if (v.exp < now) flows.delete(k); }

export function startFlow({ next = "/", oauth = null } = {}, now = Date.now()) {
  sweep(now);
  const id = crypto.randomBytes(24).toString("base64url");
  flows.set(id, { next, oauth, state: crypto.randomBytes(16).toString("base64url"), discord: null, challenge: null, mode: null, exp: now + FLOW_TTL });
  return id;
}
export function getFlow(id, now = Date.now()) {
  const f = flows.get(String(id || ""));
  return f && f.exp >= now ? f : null;
}
export const endFlow = (id) => flows.delete(String(id || ""));

export function flowCookie(id, { secure = true, clear = false } = {}) {
  return [`${FLOW_COOKIE}=${clear ? "" : id}`, "Path=/auth", "HttpOnly", "SameSite=Lax", secure ? "Secure" : "", `Max-Age=${clear ? 0 : FLOW_TTL / 1000}`].filter(Boolean).join("; ");
}

export function discordUrl(flow, base) {
  const u = new URL("https://discord.com/oauth2/authorize");
  u.searchParams.set("client_id", env().DISCORD_CLIENT_ID);
  u.searchParams.set("response_type", "code");
  u.searchParams.set("redirect_uri", `${base}/auth/discord/callback`);
  u.searchParams.set("scope", "identify");
  u.searchParams.set("state", flow.state);
  u.searchParams.set("prompt", "none");
  return u.href;
}

export async function discordCallback(flow, { code, state, base }, fetcher = fetch) {
  if (!flow || !state || state !== flow.state) throw err("登入已過期，請重新登入");
  if (!code) throw err("Discord 沒有授權");
  const tok = await fetcher("https://discord.com/api/oauth2/token", {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, signal: AbortSignal.timeout(10_000),
    body: new URLSearchParams({ client_id: env().DISCORD_CLIENT_ID, client_secret: env().DISCORD_CLIENT_SECRET, grant_type: "authorization_code", code, redirect_uri: `${base}/auth/discord/callback` }),
  }).then((r) => r.json()).catch(() => ({}));
  if (!tok.access_token) throw err("Discord 登入失敗，請重試", 502);
  const me = await fetcher("https://discord.com/api/users/@me", { headers: { authorization: `Bearer ${tok.access_token}` }, signal: AbortSignal.timeout(10_000) }).then((r) => r.json()).catch(() => ({}));
  if (!me.id || !allowedIds().includes(String(me.id))) throw err("這個 Discord 帳號不能登入", 403);
  flow.discord = { id: String(me.id), name: String(me.global_name || me.username || "") };
  flow.state = null;
  return flow;
}

export function passkeyOptions(flow, { rpId }) {
  if (!flow?.discord) throw err("請先用 Discord 登入", 401);
  const first = !passkey.hasPasskeys();
  const r = first ? passkey.registrationOptions({ rpId, userName: flow.discord.name || "chase" }) : passkey.authenticationOptions({ rpId });
  flow.challenge = r.challenge;
  flow.mode = first ? "register" : "login";
  return { mode: flow.mode, options: r.options };
}

export function passkeyVerify(flow, cred, { rpId, origin, now = Date.now() }) {
  if (!flow?.discord || !flow.challenge) throw err("請先用 Discord 登入", 401);
  const challenge = flow.challenge;
  flow.challenge = null;
  if (flow.mode === "register") {
    if (passkey.hasPasskeys()) throw err("已經有 Passkey 了，請重新登入", 409);
    passkey.verifyRegistration(cred, { challenge, origin, rpId, name: cred?.name || "第一個 Passkey", now });
  } else passkey.verifyAuthentication(cred, { challenge, origin, rpId, now });
  return flow;
}

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const STYLE = `:root{color-scheme:dark;--bg:#0b1220;--panel:#111a2e;--ink:#e2e8f0;--muted:#94a3b8;--line:#26344d;--accent:#60a5fa;--accent-ink:#0b1220;--discord:#8b93ff;--bad:#f87171}
body{margin:0;min-height:100vh;display:grid;place-items:center;background:var(--bg);color:var(--ink);font:15px/1.55 system-ui,-apple-system,"PingFang TC","Noto Sans TC",sans-serif}
.card{width:min(360px,calc(100vw - 32px));box-sizing:border-box;background:var(--panel);border:1px solid var(--line);border-radius:16px;padding:26px 24px;box-shadow:0 10px 30px rgba(0,0,0,.06)}
h1{font-size:19px;margin:0 0 4px}p{color:var(--muted);font-size:13px;margin:0 0 16px}
.btn{display:block;box-sizing:border-box;margin-top:18px;width:100%;padding:11px;border:0;border-radius:9px;background:var(--accent);color:var(--accent-ink);font:inherit;font-weight:600;cursor:pointer;text-align:center;text-decoration:none}
.btn.discord{background:var(--discord)}
.err{color:var(--bad);font-size:13px;margin:12px 0 0}`;

const shell = (body) => `<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>登入 Chase's mcp工具站</title><link rel="icon" type="image/svg+xml" href="/favicon.svg?v=20261214a"><link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png?v=20261214a"><link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png?v=20261214a"><link rel="icon" href="/favicon.ico?v=20261214a" sizes="48x48"><link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png?v=20261214a"><link rel="manifest" href="/site.webmanifest?v=20261214a"><style>${STYLE}</style></head><body>${body}</body></html>`;

export function discordPage({ title = "Chase's mcp工具站", lede = "先通過人機驗證，再用 Discord 登入、輸入驗證碼確認。登入後 30 天內不用再登入。", href, error = "" }) {
  const key = turnstileSiteKey();
  if (!key) return shell(`<div class="card"><h1>${esc(title)}</h1><p>${esc(lede)}</p>
<a class="btn discord" href="${esc(href)}">用 Discord 登入</a>
${error ? `<p class="err">${esc(error)}</p>` : ""}</div>`);
  return shell(`<form class="card" method="post" action="${esc(href)}"><h1>${esc(title)}</h1><p>${esc(lede)}</p>
<button class="btn discord" id="dgo" type="submit" disabled style="width:100%;border:0;cursor:pointer;opacity:.5">用 Discord 登入</button>
<div class="cf-turnstile" data-sitekey="${key.replace(/[^\w-]/g, "")}" data-theme="auto" data-callback="tsOk" data-expired-callback="tsOff" style="margin-top:14px"></div>
${error ? `<p class="err">${esc(error)}</p>` : ""}</form>
<script>function tsOk(){const b=document.getElementById("dgo");b.disabled=false;b.style.opacity=1}function tsOff(){const b=document.getElementById("dgo");b.disabled=true;b.style.opacity=.5}</script>
<script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>`);
}

export function passkeyPage({ first = false, who = "" }) {
  return shell(`<div class="card"><h1>${first ? "設定 Passkey" : "用 Passkey 確認"}</h1>
<p>${esc(who ? `Discord：${who}。` : "")}${first ? "第一次登入：建立這台裝置的 Passkey（Face ID / 指紋），之後就用它確認。" : "用 Face ID / 指紋 / 裝置密碼確認是你。"}</p>
<button class="btn" id="go" type="button">${first ? "建立 Passkey" : "確認"}</button>
<p class="err" id="msg"></p></div>
<script>
const b = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(s.length / 4) * 4, "=")), (c) => c.charCodeAt(0));
const s = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\\+/g, "-").replace(/\\//g, "_").replace(/=+$/, "");
const post = (p, body) => fetch(p, { method: "POST", headers: { "content-type": "application/json", "x-requested-with": "easy-web" }, body: JSON.stringify(body || {}) }).then(async (r) => { const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || r.statusText); return j; });
let busy = false;
async function go() {
  if (busy) return; busy = true; msg.textContent = "";
  try {
    if (!window.PublicKeyCredential) throw new Error("這個瀏覽器不支援 Passkey");
    const { mode, options: o } = await post("/auth/passkey/options");
    let cred;
    if (mode === "register") {
      const c = await navigator.credentials.create({ publicKey: { ...o, challenge: b(o.challenge), user: { ...o.user, id: b(o.user.id) }, excludeCredentials: o.excludeCredentials.map((x) => ({ ...x, id: b(x.id) })) } });
      cred = { id: c.id, clientDataJSON: s(c.response.clientDataJSON), attestationObject: s(c.response.attestationObject), name: navigator.platform || "" };
    } else {
      const c = await navigator.credentials.get({ publicKey: { ...o, challenge: b(o.challenge), allowCredentials: o.allowCredentials.map((x) => ({ ...x, id: b(x.id) })) } });
      cred = { id: c.id, clientDataJSON: s(c.response.clientDataJSON), authenticatorData: s(c.response.authenticatorData), signature: s(c.response.signature) };
    }
    const r = await post("/auth/passkey/verify", cred);
    location.replace(r.next);
  } catch (e) { msg.textContent = e.name === "NotAllowedError" ? "已取消，按上面的按鈕再試一次" : e.message; }
  busy = false;
}
document.getElementById("go").onclick = go;
${first ? "" : "go();"}
</script>`);
}

export const hasPasskeysNow = () => passkey.hasPasskeys();

export function codePage({ who = "", error = "" }) {
  return shell(`<form class="card" method="post" action="/auth/code">
<h1>輸入 2FA 驗證碼</h1>
<p>${esc(who ? `Discord：${who}。` : "")}打開手機的驗證器 App，輸入 Chase's mcp工具站 的 6 位數。</p>
<input name="code" inputmode="numeric" pattern="[0-9 ]{6,7}" maxlength="7" autocomplete="one-time-code" required autofocus style="width:100%;box-sizing:border-box;padding:10px;border:1px solid var(--line);border-radius:9px;background:var(--bg);color:var(--ink);font:600 22px ui-monospace,Menlo,monospace;letter-spacing:.25em;text-align:center">
<button class="btn" type="submit" style="margin-top:14px;width:100%;border:0;cursor:pointer">確認</button>
${error ? `<p class="err">${esc(error)}</p>` : ""}</form>`);
}

export function codeTry(flow) {
  if (!flow?.discord) throw err("請先用 Discord 登入", 401);
  flow.tries = (flow.tries || 0) + 1;
  if (flow.tries > 5) throw err("錯太多次了，請重新登入", 429);
  return flow;
}
