import crypto from "node:crypto";
import fs from "node:fs";
import { markSeen, readJsonGuarded, writeJsonAtomic } from "../lib/fs.js";
import os from "node:os";
import path from "node:path";

const CHALLENGE_TTL = 5 * 60_000;
const MAX_KEYS = 20;

export const passkeyFile = () => process.env.PASSKEY_FILE
  || path.join(process.env.EASY_MCP_HOME || path.join(os.homedir(), ".easy-mcp"), "passkeys.json");
const b64u = (buf) => Buffer.from(buf).toString("base64url");
const fromB64u = (s) => Buffer.from(String(s || ""), "base64url");
const sha256 = (buf) => crypto.createHash("sha256").update(buf).digest();
const err = (msg, status = 400) => Object.assign(new Error(msg), { status });

function load() {
  return { keys: [], ...readJsonGuarded(passkeyFile(), { keys: [] }, { validate: (v) => v && typeof v === "object" && !Array.isArray(v) && (v.keys === undefined || Array.isArray(v.keys)) }) };
}
function save(db) {
  const file = passkeyFile();
  writeJsonAtomic(file, db, { pretty: 2 });
  markSeen(file);
}

export const hasPasskeys = () => load().keys.length > 0;
export function removePasskey(id) {
  const db = load();
  const before = db.keys.length;
  db.keys = db.keys.filter((k) => k.id !== id);
  if (db.keys.length === before) throw err("找不到這個 Passkey", 404);
  save(db);
  return { ok: true };
}

export function cbor(buf, at = 0) {
  const head = buf[at], major = head >> 5, info = head & 31;
  let len = info, p = at + 1;
  if (info === 24) { len = buf[p]; p += 1; }
  else if (info === 25) { len = buf.readUInt16BE(p); p += 2; }
  else if (info === 26) { len = buf.readUInt32BE(p); p += 4; }
  else if (info === 27) { len = Number(buf.readBigUInt64BE(p)); p += 8; }
  else if (info > 27 && major !== 7) throw err("CBOR 格式不支援");
  if (major === 0) return [len, p];
  if (major === 1) return [-1 - len, p];
  if (major === 2) return [buf.subarray(p, p + len), p + len];
  if (major === 3) return [buf.subarray(p, p + len).toString("utf8"), p + len];
  if (major === 4) { const out = []; for (let i = 0; i < len; i++) { const [v, n] = cbor(buf, p); out.push(v); p = n; } return [out, p]; }
  if (major === 5) { const out = new Map(); for (let i = 0; i < len; i++) { const [k, n] = cbor(buf, p); const [v, m] = cbor(buf, n); out.set(k, v); p = m; } return [out, p]; }
  if (major === 7) return [info === 21 ? true : info === 20 ? false : null, p];
  throw err("CBOR 格式不支援");
}

function coseToJwk(m) {
  const kty = m.get(1), alg = m.get(3);
  if (kty === 2 && alg === -7) return { alg, jwk: { kty: "EC", crv: "P-256", x: b64u(m.get(-2)), y: b64u(m.get(-3)) } };
  if (kty === 3 && alg === -257) return { alg, jwk: { kty: "RSA", n: b64u(m.get(-1)), e: b64u(m.get(-2)) } };
  throw err("這種 Passkey 不支援（只收 ES256 / RS256）");
}

function checkClient(clientDataB64, type, challenge, origin) {
  const raw = fromB64u(clientDataB64);
  let c;
  try { c = JSON.parse(raw.toString("utf8")); } catch { throw err("Passkey 回應格式不對"); }
  if (c.type !== type) throw err("Passkey 回應類型不對");
  if (!challenge || c.challenge !== challenge) throw err("Passkey 驗證已過期，請重試");
  if (c.origin !== origin) throw err(`Passkey 來源不對（${c.origin}）`);
  return raw;
}

function checkAuthData(auth, rpId) {
  if (auth.length < 37) throw err("Passkey 資料不完整");
  if (!auth.subarray(0, 32).equals(sha256(Buffer.from(rpId)))) throw err("Passkey 不是這個網站的");
  const flags = auth[32];
  if (!(flags & 0x01) || !(flags & 0x04)) throw err("需要 Face ID / 指紋 / 裝置密碼確認");
  return { flags, count: auth.readUInt32BE(33) };
}

export function registrationOptions({ rpId, rpName = "Chase's mcp工具站", userName = "chase" }) {
  const challenge = b64u(crypto.randomBytes(32));
  return {
    challenge,
    options: {
      challenge, rp: { id: rpId, name: rpName },
      user: { id: b64u(sha256(Buffer.from(`easy-mcp:${userName}`)).subarray(0, 16)), name: userName, displayName: userName },
      pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
      authenticatorSelection: { residentKey: "preferred", userVerification: "required" },
      attestation: "none", timeout: CHALLENGE_TTL,
      excludeCredentials: load().keys.map((k) => ({ type: "public-key", id: k.id })),
    },
  };
}

export function verifyRegistration(cred, { challenge, origin, rpId, name = "", now = Date.now() }) {
  checkClient(cred?.clientDataJSON, "webauthn.create", challenge, origin);
  const [att] = cbor(fromB64u(cred.attestationObject));
  const auth = att instanceof Map ? att.get("authData") : null;
  if (!Buffer.isBuffer(auth)) throw err("Passkey 回應格式不對");
  const { flags } = checkAuthData(auth, rpId);
  if (!(flags & 0x40)) throw err("Passkey 沒有附上公鑰");
  const idLen = auth.readUInt16BE(53);
  const id = b64u(auth.subarray(55, 55 + idLen));
  const [cose] = cbor(auth, 55 + idLen);
  const { alg, jwk } = coseToJwk(cose);
  crypto.createPublicKey({ key: jwk, format: "jwk" });
  const db = load();
  if (db.keys.some((k) => k.id === id)) throw err("這個 Passkey 已經登記過了");
  if (db.keys.length >= MAX_KEYS) throw err(`最多 ${MAX_KEYS} 個 Passkey`);
  db.keys.push({ id, alg, jwk, count: auth.readUInt32BE(33), name: String(name || "").slice(0, 60) || `Passkey ${db.keys.length + 1}`, created: now, used: null });
  save(db);
  return { id };
}

export function authenticationOptions({ rpId }) {
  const challenge = b64u(crypto.randomBytes(32));
  return { challenge, options: { challenge, rpId, userVerification: "required", timeout: CHALLENGE_TTL, allowCredentials: load().keys.map((k) => ({ type: "public-key", id: k.id })) } };
}

export function verifyAuthentication(cred, { challenge, origin, rpId, now = Date.now() }) {
  const clientRaw = checkClient(cred?.clientDataJSON, "webauthn.get", challenge, origin);
  const db = load();
  const key = db.keys.find((k) => k.id === cred.id);
  if (!key) throw err("這個 Passkey 沒有登記", 401);
  const auth = fromB64u(cred.authenticatorData);
  const { count } = checkAuthData(auth, rpId);
  const data = Buffer.concat([auth, sha256(clientRaw)]);
  const pub = crypto.createPublicKey({ key: key.jwk, format: "jwk" });
  if (!crypto.verify("sha256", data, pub, fromB64u(cred.signature))) throw err("Passkey 簽章不對", 401);
  if (count && key.count && count <= key.count) throw err("Passkey 計數不對（可能被複製）", 401);
  key.count = count;
  key.used = now;
  save(db);
  return { id: key.id };
}
