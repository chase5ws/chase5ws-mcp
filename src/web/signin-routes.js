import { sessionKey } from "./device-auth.js";
import * as oauth from "./oauth.js";
import { turnstileOk, turnstileSiteKey } from "./turnstile.js";
import { cookieValue, makeSession, sessionCookie } from "./session.js";
import * as signin from "./signin.js";
import { clientIp } from "./clientip.js";
import { send, readBody, readForm, baseUrl, CORS } from "./http-util.js";

export async function handleOAuth(req, res, p, url, { user, pass }) {
  const html = (status, body, headers = {}) => send(res, status, body, { "content-type": "text/html; charset=utf-8", "x-frame-options": "DENY", ...headers });
  const fail = (e) => send(res, e.status || 400, { error: e.oauth || "server_error", error_description: e.message }, CORS);
  if (req.method === "OPTIONS") { res.writeHead(204, CORS); return res.end(); }
  try {
    if (req.method === "POST" && p === "/oauth/register") return send(res, 201, oauth.registerClient(await readForm(req), Date.now(), { contentType: req.headers["content-type"] }), CORS);
    if (req.method === "POST" && p === "/oauth/token") return send(res, 200, oauth.token(await readForm(req), Date.now(), { authorization: req.headers.authorization }), { ...CORS, pragma: "no-cache" });
    if (req.method === "POST" && p === "/oauth/revoke") { const b = await readForm(req); return send(res, 200, oauth.revokeToken(b.token), CORS); }
  } catch (e) { return fail(e); }
  if (p === "/oauth/authorize") {
    const q = req.method === "POST" ? await readForm(req) : Object.fromEntries(url.searchParams);
    try {
      await oauth.prepareClient(q);
      const guest = oauth.checkAuthorize(q).guest;
      if (signin.discordOn() && !guest) {
        const r = oauth.checkAuthorize(q);
        return html(200, signin.discordPage({ title: `允許「${r.client_name}」使用 Chase's mcp工具站？`, lede: "它將能使用你在 easy-mcp 的工具。用 Discord 登入、再用 Passkey 確認後就會允許；之後可以在設定頁撤銷。", href: `/auth/discord?f=${signin.startFlow({ oauth: r })}` }));
      }
      if (req.method === "GET") return html(200, oauth.signInPage(oauth.checkAuthorize(q)));
      if (req.method === "POST") {
        if (!guest && !(await turnstileOk(q["cf-turnstile-response"], clientIp(req)))) throw Object.assign(new Error("人機驗證沒通過，請再試一次"), { status: 400, req: oauth.checkAuthorize(q) });
        res.writeHead(302, { location: oauth.approve(q, { user, pass, ip: clientIp(req) }), "cache-control": "no-store" }); return res.end();
      }
    } catch (e) {
      if (e.req) return html(e.status || 400, oauth.signInPage(e.req, { error: e.message }));
      if (e.redirect) {
        const u = new URL(e.redirect); u.searchParams.set("error", e.oauth); u.searchParams.set("error_description", e.message); if (e.state) u.searchParams.set("state", e.state);
        res.writeHead(302, { location: u.href }); return res.end();
      }
      return html(e.status || 400, `<!doctype html><meta charset="utf-8"><title>easy-mcp</title><p style="font:15px system-ui;padding:24px">${String(e.message).replace(/[<>&]/g, "")}</p>`);
    }
  }
  return send(res, 404, { error: "not found" });
}

export const HTML = { "content-type": "text/html; charset=utf-8", "x-frame-options": "DENY", "cache-control": "no-store" };
export const PAGE_CSP = "frame-ancestors 'none'; object-src 'none'; base-uri 'self'";
const safeNext = (n) => (/^\/(?!\/)[^\s]*$/.test(n || "") ? n : "/");
export const discordLogin = (next, error = "") => signin.discordPage({ href: `/auth/discord?next=${encodeURIComponent(safeNext(next))}`, error });

function finishSignin(res, flow, id, { user, pass, secure }) {
  signin.endFlow(id);
  const cookies = [signin.flowCookie("", { secure, clear: true })];
  let next;
  if (flow.oauth) next = oauth.issueCode(flow.oauth);
  else { next = flow.next || "/"; cookies.push(sessionCookie(makeSession(user, sessionKey(pass)), { secure })); }
  res.writeHead(303, { location: next, "set-cookie": cookies, "cache-control": "no-store" });
  return res.end();
}

export async function handleSignin(req, res, p, url, { user, pass, secure }) {
  const base = baseUrl(req), b = new URL(base);
  const id = cookieValue(req.headers.cookie, signin.FLOW_COOKIE);
  const flow = signin.getFlow(id);
  const restart = (e) => (flow?.oauth ? `/auth/discord?f=${signin.startFlow({ oauth: flow.oauth })}` : `/auth/discord?next=${encodeURIComponent(flow?.next || "/")}`);
  try {
    if (p === "/auth/discord" && (req.method === "GET" || req.method === "POST")) {
      if (turnstileSiteKey()) {
        const here = url.pathname + url.search;
        if (req.method === "GET") return send(res, 200, signin.discordPage({ href: here }), HTML);
        if (!(await turnstileOk((await readForm(req))["cf-turnstile-response"], clientIp(req)))) return send(res, 400, signin.discordPage({ href: here, error: "人機驗證沒通過，請再試一次" }), HTML);
      }
      const f = url.searchParams.get("f");
      const fid = f && signin.getFlow(f) ? f : signin.startFlow({ next: safeNext(url.searchParams.get("next")) });
      res.writeHead(302, { location: signin.discordUrl(signin.getFlow(fid), base), "set-cookie": signin.flowCookie(fid, { secure }), "cache-control": "no-store" });
      return res.end();
    }
    if (req.method === "GET" && p === "/auth/discord/callback") {
      if (url.searchParams.get("error") === "interaction_required" && flow) {
        const u = new URL(signin.discordUrl(flow, base)); u.searchParams.delete("prompt");
        res.writeHead(302, { location: u.href, "cache-control": "no-store" }); return res.end();
      }
      await signin.discordCallback(flow, { code: url.searchParams.get("code"), state: url.searchParams.get("state"), base });
      res.writeHead(303, { location: oauth.twofaUsable() ? "/auth/code" : "/auth/passkey", "cache-control": "no-store" }); return res.end();
    }
    if (p === "/auth/code" && oauth.twofaUsable()) {
      if (!flow?.discord) return send(res, 401, discordLogin("/", "登入已過期，請重新登入"), HTML);
      if (req.method === "GET") return send(res, 200, signin.codePage({ who: flow.discord.name }), HTML);
      if (req.method === "POST") {
        signin.codeTry(flow);
        const form = await readForm(req);
        if (!oauth.twofaCheck(form.code)) return send(res, 400, signin.codePage({ who: flow.discord.name, error: "驗證碼不對，看手機上最新的 6 位數再試一次" }), HTML);
        return finishSignin(res, flow, id, { user, pass, secure });
      }
    }
    if (req.method === "GET" && p === "/auth/passkey") {
      if (!flow?.discord) return send(res, 401, discordLogin("/", "登入已過期，請重新登入"), HTML);
      return send(res, 200, signin.passkeyPage({ first: !signin.hasPasskeysNow(), who: flow.discord.name }), HTML);
    }
    if (req.method === "POST" && req.headers["x-requested-with"] !== "easy-web") return send(res, 403, { error: "forbidden" });
    if (oauth.twofaUsable() && p.startsWith("/auth/passkey")) return send(res, 403, { error: "已改用 2FA 驗證碼登入" });
    if (req.method === "POST" && p === "/auth/passkey/options") return send(res, 200, signin.passkeyOptions(flow, { rpId: b.hostname }));
    if (req.method === "POST" && p === "/auth/passkey/verify") {
      signin.passkeyVerify(flow, await readBody(req), { rpId: b.hostname, origin: b.origin });
      signin.endFlow(id);
      const cookies = [signin.flowCookie("", { secure, clear: true })];
      let next;
      if (flow.oauth) next = oauth.issueCode(flow.oauth);
      else { next = flow.next || "/"; cookies.push(sessionCookie(makeSession(user, sessionKey(pass)), { secure })); }
      return send(res, 200, { next }, { "set-cookie": cookies });
    }
  } catch (e) {
    if (p.startsWith("/auth/passkey/")) return send(res, e.status || 400, { error: e.message });
    if (p === "/auth/code" && e.status === 429) { signin.endFlow(id); }
    return send(res, e.status || 400, signin.discordPage({ href: restart(e), error: e.message }), HTML);
  }
  return send(res, 404, { error: "not found" });
}
