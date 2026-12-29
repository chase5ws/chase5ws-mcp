import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ROOT, VERSION } from "../config.js";
import { readText } from "../lib/fs.js";
import { ALWAYS_FILE, AUTOINSTALL_FILE, WHEN_FILE, autoInstallIn, categories, renderAutoInstall, cleanSettings, renderAlways, renderWhen } from "../skills/registry.js";
import { githubTarget, queueRepoFile, saveStatus } from "../lib/repo.js";
import { restoreWebSaves } from "../lib/web-saves.js";
import { handleMcp, mcpAllowed } from "../mcp-http.js";
import * as oauth from "./oauth.js";
import { publicSkills as guestSkills } from "../guest.js";
import { turnstileOk, turnstileWidget } from "./turnstile.js";
import { checkSession, clearFails, cookieValue, loginPage, makeSession, noteFail, sessionCookie, storedSecret, tooManyFails } from "./session.js";
import * as signin from "./signin.js";
import { commitInfo } from "../lib/buildinfo.js";
import { AUTHOR_FILE, authorRules } from "../instructions.js";
import { ROBOTS, etagOf, rateLimiter } from "./limits.js";
import { createHealth, installShutdown } from "../lib/shutdown.js";
import { flushUsageCount } from "../lib/usage-count.js";
import { clientIp } from "./clientip.js";
import { CORS, baseUrl, checkAuth, safeEqual, send, sendCached, readBody, readRaw } from "./http-util.js";
import { ICONS, ICON_TYPES, BRAND_DIR, brandManifest, pageData, iconData } from "./assets.js";
import { installLine, listSkills, publicSkills, skillText } from "./public-skills.js";
import { denyDevice, isOwnerRequest, sessionKey } from "./device-auth.js";
import { HTML, PAGE_CSP, discordLogin, handleOAuth, handleSignin } from "./signin-routes.js";

export { assetVersion, ASSET_FILES, ASSET_V_MARK } from "./assets.js";
export { checkAuth } from "./http-util.js";
export { installLine } from "./public-skills.js";
export { deviceAuth } from "./device-auth.js";

export const health = createHealth();

const repoRel = (file) => path.relative(ROOT, file).split(path.sep).join("/");
const savedNote = (results) => results.every((r) => r.github === "unchanged") ? "沒有變更"
  : results.some((r) => r.github === "queued") ? "已生效，正在背景存進 GitHub"
  : results.some((r) => r.github === "committed") ? "已存進 GitHub，現在就生效（雲端會自動重新部署；本機 git pull 就會同步）"
  : "已存檔，現在就生效（沒有設定 GITHUB_TOKEN，所以沒有推到 GitHub）";

function mcpInfo(req, webLogin) {
  return webLogin ? { url: `${baseUrl(req)}/mcp`, oauth: true } : { url: `${baseUrl(req)}/mcp`, local: true };
}

export function isAuthPath(p, method = "GET") {
  return (method === "POST" && (p === "/login" || p === "/oauth/token" || p === "/oauth/register" || p.startsWith("/api/oauth/2fa/")))
    || p === "/oauth/authorize" || p.startsWith("/auth/");
}

export function webCredentials(env = process.env) {
  if ((env.WEB_USER && env.WEB_PASSWORD) || !signin.discordOn()) return { user: env.WEB_USER, pass: env.WEB_PASSWORD };
  return { user: "discord", pass: storedSecret(env) };
}

export function createWebServer({ user, pass } = webCredentials()) {
  const isSignedIn = (req) => !(user || pass) || checkSession(cookieValue(req.headers.cookie), user, sessionKey(pass)) || (!signin.discordOn() && !oauth.loginTwofaOn() && checkAuth(req.headers.authorization, user, pass));
  const limited = rateLimiter({ limit: Number(process.env.RATE_LIMIT) || 600 });
  const authLimited = rateLimiter({ limit: Number(process.env.AUTH_RATE_LIMIT) || 30 });
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, "http://x");
    const p = url.pathname;
    try {
      if (p === "/health") { const h = health.check(); return send(res, h.status, { ...h.body, version: VERSION }); }
      if (req.method === "GET" && p === "/robots.txt") return send(res, 200, ROBOTS, { "cache-control": "public, max-age=86400" });
      if (req.method === "GET" && ICONS[p]) {
        const icon = iconData(ICONS[p]);
        return sendCached(req, res, icon.data, icon.etag, { "content-type": ICON_TYPES[path.extname(ICONS[p])], "cache-control": "public, no-cache" });
      }
      if (req.method === "GET" && (p === "/assets" || p.startsWith("/assets/"))) {
        const items = brandManifest(), base = baseUrl(req);
        if (p === "/assets" || p === "/assets/") {
          const mdH = { "content-type": "text/markdown; charset=utf-8", "access-control-allow-origin": "*", "cache-control": "public, max-age=300" };
          const body = (`# Chase.Tseng brand assets\n\nThe author's logos and avatar. **Use them only when the user asks** (e.g. "add my logo"); never on your own initiative. White version for dark backgrounds, black for light ones, monogram for small square spots. Download the PNG (transparent background) and place it where the user wants.\n\n`
            + items.map((a) => `- [${a.title}](${base}/assets/${a.file}) — ${a.size}. ${a.use}`).join("\n") + "\n");
          return sendCached(req, res, body, etagOf(body), mdH);
        }
        const item = items.find((a) => "/assets/" + a.file === p);
        if (!item) return send(res, 404, "Asset not found. See " + base + "/assets", { "content-type": "text/markdown; charset=utf-8" });
        const data = fs.readFileSync(path.join(BRAND_DIR, item.file));
        return sendCached(req, res, data, etagOf(data), { "content-type": "image/png", "access-control-allow-origin": "*", "cache-control": "public, max-age=3600" });
      }
      const wait = limited(clientIp(req)) || (isAuthPath(p, req.method) && authLimited(clientIp(req)));
      if (wait) return send(res, 429, { error: "請求太多，請稍後再試" }, { "retry-after": String(wait) });
      if (req.method === "GET" && process.env.PUBLIC_SKILLS !== "0" && (p === "/s" || p.startsWith("/s/"))) return publicSkills(req, res, p.slice(3), { owner: isSignedIn(req) || isOwnerRequest(req) });
      if (req.method === "GET" && p === "/api/auth/check") {
        if (denyDevice(req, res)) return;
        return send(res, 200, { ok: true, via: "device" });
      }
      const oauthOn = Boolean(user && pass);
      if (oauthOn && p.startsWith("/.well-known/oauth-protected-resource")) return send(res, 200, oauth.protectedResource(baseUrl(req), p.slice(37).replace(/\/$/, "")), CORS);
      if (oauthOn && (p.startsWith("/.well-known/oauth-authorization-server") || p === "/.well-known/openid-configuration")) return send(res, 200, oauth.authServerMetadata(baseUrl(req)), CORS);
      if (oauthOn && p.startsWith("/oauth/")) return await handleOAuth(req, res, p, url, { user, pass });
      const accept = String(req.headers.accept || "");
      const mcpAtRoot = p === "/" && (req.method === "POST" || req.method === "DELETE" || (req.method === "GET" && /text\/event-stream/.test(accept) && !/text\/html/.test(accept)));
      if (p === "/mcp" || p.startsWith("/mcp/") || mcpAtRoot) {
        const token = p.startsWith("/mcp/") ? decodeURIComponent(p.slice(5)) : "";
        const bearer = /^Bearer\s+(.+)$/i.exec(req.headers.authorization || "")?.[1];
        const signedIn = oauthOn && !token && oauth.accessAllowed(bearer);
        if (mcpAtRoot && process.env.PUBLIC_SKILLS !== "0" && !req.headers.authorization && !signedIn) return await handleMcp(req, res, { guest: true });
        if (!signedIn && !mcpAllowed(req, token, { webLogin: Boolean(user || pass) })) {
          if (oauthOn && !token) return send(res, 401, { error: "unauthorized" }, { ...CORS, "www-authenticate": `Bearer resource_metadata="${baseUrl(req)}/.well-known/oauth-protected-resource${mcpAtRoot ? "" : "/mcp"}"` });
          return send(res, 404, { error: "not found" });
        }
        const guest = signedIn && oauth.isGuest(bearer);
        return await handleMcp(req, res, { owner: !guest && Boolean(signedIn || process.env.MCP_TOKEN), guest });
      }
      const loginOn = Boolean(user || pass);
      const secure = /https/i.test(String(req.headers["x-forwarded-proto"] || "")) || Boolean(req.socket.encrypted);
      if (signin.discordOn() && p.startsWith("/auth/")) return await handleSignin(req, res, p, url, { user, pass, secure });
      if (signin.discordOn() && p === "/login" && req.method === "POST") return send(res, 403, discordLogin("/", "已改用 Discord 登入"), HTML);
      if (loginOn && p === "/login" && req.method === "POST") {
        const f = Object.fromEntries(new URLSearchParams(await readRaw(req, 64 * 1024)));
        const next = /^\/(?!\/)[^\s]*$/.test(f.next || "") ? f.next : "/";
        const card = (error, status) => send(res, status, loginPage({ error, next, extra: turnstileWidget(), twofa: oauth.loginTwofaOn() }), { "content-type": "text/html; charset=utf-8", "x-frame-options": "DENY", "cache-control": "no-store" });
        const ip = clientIp(req);
        if (tooManyFails(ip)) return card("錯太多次了，15 分鐘後再試", 429);
        if (!(await turnstileOk(f["cf-turnstile-response"], ip))) return card("人機驗證沒通過，請再試一次", 400);
        const okUser = safeEqual(f.username || "", user || "") & safeEqual(f.password || "", pass || "");
        if (!okUser) { noteFail(ip); return card("帳號或密碼不對", 401); }
        if (oauth.loginTwofaOn()) {
          let ok;
          try { ok = oauth.twofaCheck(f.code); } catch (e) { if (e.store) return card(e.message, 503); throw e; }
          if (!ok) { noteFail(ip); return card("驗證碼不對，看手機上最新的 6 位數再試一次", 401); }
        }
        clearFails(ip);
        res.writeHead(303, { location: next, "set-cookie": sessionCookie(makeSession(user, sessionKey(pass)), { secure }), "cache-control": "no-store" });
        return res.end();
      }
      if (loginOn && p === "/logout" && req.method === "POST") {
        res.writeHead(303, { location: "/", "set-cookie": sessionCookie("", { secure, clear: true }) });
        return res.end();
      }
      if (!isSignedIn(req)) {
        if (req.method === "GET" && !p.startsWith("/api/") && signin.discordOn()) return send(res, 401, discordLogin(url.pathname + url.search), HTML);
        if (req.method === "GET" && !p.startsWith("/api/")) {
          return send(res, 401, loginPage({ next: url.pathname + url.search, extra: turnstileWidget(), twofa: oauth.loginTwofaOn() }), { "content-type": "text/html; charset=utf-8", "x-frame-options": "DENY", "cache-control": "no-store" });
        }
        return send(res, 401, { error: "請先登入" });
      }
      if (req.method !== "GET" && req.headers["x-requested-with"] !== "easy-web") return send(res, 403, { error: "forbidden" });
      let m;

      if (req.method === "GET" && p === "/") {
        const pg = pageData();
        return sendCached(req, res, pg.data, pg.etag, { "content-type": "text/html; charset=utf-8", "x-frame-options": "DENY", "content-security-policy": PAGE_CSP, "cache-control": "private, no-cache" });
      }
      if (req.method === "GET" && p === "/api/status") {
        return send(res, 200, { version: VERSION, commit: await commitInfo(), auth: Boolean(user || pass) });
      }
      if (req.method === "GET" && p === "/api/skills") return send(res, 200, listSkills());
      if (req.method === "GET" && p === "/api/home") {
        return send(res, 200, { github: Boolean(githubTarget()), mcp: mcpInfo(req, Boolean(user || pass)),
          skillsUrl: process.env.PUBLIC_SKILLS === "0" ? null : baseUrl(req) + "/s", rules: authorRules(), author: readText(AUTHOR_FILE()) || "" });
      }
      if (req.method === "GET" && p === "/api/saves") return send(res, 200, { ...saveStatus(), github: Boolean(githubTarget()) });
      if (req.method === "GET" && p === "/api/autoinstall") {
        return send(res, 200, categories().flatMap((c) => c.setups.map((st) => ({ keyword: st.id, label: st.id === c.keyword ? c.label : `${c.label} · ${st.id}`, check: st.check, install: st.install, note: st.note, auto: st.auto, line: installLine(st) }))));
      }
      if (req.method === "PUT" && p === "/api/autoinstall") {
        const b = await readBody(req);
        const st = categories().flatMap((c) => c.setups).find((x) => x.id === b.keyword);
        if (!st || typeof b.auto !== "boolean") return send(res, 400, { error: "要給 keyword（有自動安裝的分類）和 auto（true / false）" });
        const r = queueRepoFile(repoRel(AUTOINSTALL_FILE()), (t) => renderAutoInstall(t, { ...autoInstallIn(t), [st.id]: b.auto }), `網頁${b.auto ? "打開" : "關閉"}自動安裝：${st.id}`);
        return send(res, 200, { ok: true, keyword: st.id, auto: b.auto, note: savedNote([r]) });
      }
      if (req.method === "GET" && p === "/api/oauth") return send(res, 200, { discord: signin.discordOn(), enabled: Boolean(user && pass), url: `${baseUrl(req)}/mcp`, twofa: oauth.twofaStatus(), grants: oauth.listGrants(), redirects: oauth.listRedirects(), keys: oauth.listKeys(), authorize_url: `${baseUrl(req)}/oauth/authorize`, token_url: `${baseUrl(req)}/oauth/token`, public_skills: guestSkills().map((s) => s.name) });
      if (req.method === "POST" && p === "/api/oauth/keys") return send(res, 200, oauth.createKey((await readBody(req)).name), { "cache-control": "no-store" });
      if (req.method === "POST" && (m = /^\/api\/oauth\/keys\/([\w-]+)\/secret$/.exec(p))) return send(res, 200, oauth.renewKey(m[1]), { "cache-control": "no-store" });
      if (req.method === "DELETE" && (m = /^\/api\/oauth\/keys\/([\w-]+)$/.exec(p))) return send(res, 200, oauth.removeKey(m[1]));
      if (req.method === "POST" && p === "/api/oauth/2fa/setup") return send(res, 200, oauth.twofaSetup({ label: String(user || "owner"), issuer: "Chase's mcp" }));
      if (req.method === "POST" && p === "/api/oauth/2fa/confirm") {
        oauth.twofaConfirm((await readBody(req)).code);
        const secure = /https/i.test(String(req.headers["x-forwarded-proto"] || "")) || Boolean(req.socket.encrypted);
        return send(res, 200, { ok: true, twofa: oauth.twofaStatus() }, { "set-cookie": sessionCookie(makeSession(user, sessionKey(pass)), { secure }) });
      }
      if (req.method === "POST" && p === "/api/oauth/2fa/reset") return send(res, 200, oauth.twofaReset((await readBody(req)).code));
      if (req.method === "POST" && p === "/api/oauth/redirects") return send(res, 200, oauth.allowRedirect((await readBody(req)).uri));
      if (req.method === "DELETE" && p === "/api/oauth/redirects") return send(res, 200, oauth.disallowRedirect(url.searchParams.get("uri") || ""));
      if (req.method === "DELETE" && (m = /^\/api\/oauth\/grants\/([\w-]+)$/.exec(p))) return send(res, 200, oauth.removeGrant(m[1]));
      if (req.method === "PUT" && p === "/api/skill-settings") {
        const data = cleanSettings(await readBody(req));
        const results = [];
        results.push(queueRepoFile(repoRel(ALWAYS_FILE()), (t) => renderAlways(t, data.always), "網頁更新常駐 skill"));
        results.push(queueRepoFile(repoRel(WHEN_FILE()), (t) => renderWhen(t, data.when), "網頁更新適用情境"));
        return send(res, 200, { ok: true, ...data, note: savedNote(results) });
      }
      if (req.method === "GET" && (m = /^\/api\/skills\/([^/]+)$/.exec(p))) {
        m[1] = decodeURIComponent(m[1]);
        const text = skillText(m[1]);
        return text ? send(res, 200, text) : send(res, 404, "找不到這個 skill");
      }
      return send(res, 404, { error: "not found" });
    } catch (e) {
      if (!res.headersSent) send(res, e.status || 400, { error: e.message });
    }
  });
  server.keepAliveTimeout = 95_000;
  server.headersTimeout = 100_000;
  return server;
}

export function startWeb() {
  const { user, pass } = webCredentials();
  const port = Number(process.env.PORT) || 3000;
  if (!(user && pass) && (process.env.RAILWAY_ENVIRONMENT || process.env.NODE_ENV === "production")) {
    console.error("請先設定 Discord 登入（DISCORD_CLIENT_ID、DISCORD_CLIENT_SECRET、DISCORD_USER_ID）或 WEB_USER 和 WEB_PASSWORD（Railway → Variables），否則不啟動。");
    process.exit(1);
  }
  const host = process.env.HOST || (user || pass ? "0.0.0.0" : "127.0.0.1");
  if (!githubTarget()) restoreWebSaves();
  const web = createWebServer({ user, pass });
  installShutdown(web, { onDrain: () => health.drain(), onClose: () => { flushUsageCount(); } });
  web.listen(port, host, () => {
    console.log(`easy-mcp web ${VERSION} → http://${host === "0.0.0.0" ? "localhost" : host}:${port}`);
    console.log(signin.discordOn() ? "登入：Discord + Passkey" : user || pass ? "登入：WEB_USER / WEB_PASSWORD" : "沒有設定登入：只開放本機 (127.0.0.1)");
    console.log((user || pass) ? "遠端 MCP：/mcp（OAuth 登入：帳號密碼＋2FA）" : `遠端 MCP：http://localhost:${port}/mcp`);
    console.log(githubTarget() ?`保存會 commit 到 GitHub ${githubTarget().repo}` : "沒有 GITHUB_TOKEN：保存只改本機檔案");
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) startWeb();
