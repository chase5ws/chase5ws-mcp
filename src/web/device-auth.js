import * as oauth from "./oauth.js";
import { send } from "./http-util.js";

export function deviceAuth(req) {
  if (oauth.ownerBearer(req.headers.authorization)) return null;
  return { error: oauth.bearerOf(req.headers.authorization) ? "裝置憑證失效或不對：在這台 Mac 重新跑 node scripts/device-login.mjs" : "要先登入這台 Mac：node scripts/device-login.mjs（帳號密碼＋2FA）" };
}
export const isOwnerRequest = (req) => Boolean(oauth.ownerBearer(req.headers.authorization));
export function denyDevice(req, res) {
  const d = deviceAuth(req);
  if (!d) return false;
  send(res, 401, d, { "www-authenticate": "Bearer" });
  return true;
}
export const sessionKey = (pass) => { const e = oauth.twofaEpoch(); return e ? `${pass}\0totp:${e}` : pass; };
