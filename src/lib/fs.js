import fs from "node:fs";
import path from "node:path";
import { LIMITS } from "../config.js";

export function readText(file) {
  try { return fs.readFileSync(file, "utf8"); } catch { return null; }
}

const parsedCache = new Map();

export function readParsed(file, parse) {
  let st;
  try { st = fs.statSync(file, { bigint: true, throwIfNoEntry: false }); } catch { st = null; }
  if (!st || !st.isFile()) { parsedCache.delete(file); return parse(null); }
  const sig = `${st.ino}:${st.size}:${st.mtimeNs}:${st.ctimeNs}`;
  const hit = parsedCache.get(file);
  if (hit && hit.sig === sig && hit.parse === parse) return hit.value;
  const value = parse(readText(file) ?? "");
  parsedCache.set(file, { sig, parse, value });
  return value;
}

export function exists(file) {
  return fs.existsSync(file);
}

export function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

export function writeAtomic(file, text, { mode, fsync = false } = {}) {
  const tmp = `${file}.tmp-${process.pid}-${Math.random().toString(36).slice(2, 8)}`;
  const fd = fs.openSync(tmp, "w", mode ?? 0o666);
  try {
    fs.writeSync(fd, text);
    if (fsync) fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
  try {
    fs.renameSync(tmp, file);
  } catch (e) {
    try { fs.rmSync(tmp, { force: true }); } catch {}
    throw e;
  }
}

export function writeJsonAtomic(file, data, { mode = 0o600, fsync = true, pretty = 0, newline = false } = {}) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  writeAtomic(file, JSON.stringify(data, null, pretty || undefined) + (newline ? "\n" : ""), { mode, fsync });
}

export function readJsonSafe(file, fallback, { validate, label = path.basename(file) } = {}) {
  let raw;
  try {
    raw = fs.readFileSync(file, "utf8");
  } catch (e) {
    if (e.code === "ENOENT") return typeof fallback === "function" ? fallback() : fallback;
    throw e;
  }
  let value, ok = true;
  try {
    value = JSON.parse(raw);
    if (validate && !validate(value)) ok = false;
  } catch {
    ok = false;
  }
  if (ok) return value;
  const kept = `${file}.corrupt-${new Date().toISOString().replace(/[:.]/g, "-")}`;
  try { fs.renameSync(file, kept); } catch (e) { throw new Error(`${label} 內容損毀且無法改名保留：${e.message}`); }
  console.error(`[easy-mcp] ${label} 內容損毀，已改名保留為 ${path.basename(kept)}，改用預設值`);
  return typeof fallback === "function" ? fallback() : fallback;
}

const storeError = (msg) => Object.assign(new Error(msg), { status: 503, store: true });
const seenFile = (file) => `${file}.seen`;
const corruptCopies = (file) => {
  try { return fs.readdirSync(path.dirname(file)).filter((n) => n.startsWith(`${path.basename(file)}.corrupt-`)); } catch { return []; }
};

export const guardedRecoveryHint = (label) =>
  `復原步驟：(1) 先從備份還原原檔 ${label}；(2) 若沒有備份，須同時移走 ${label}.corrupt-* 與 ${label}.seen 重新設定（注意：這會讓 2FA 與 Passkey 變成未設定，登入後請立刻重設；詳見 docs/OPERATIONS.md）`;

export function markSeen(file) {
  try { if (!fs.existsSync(seenFile(file))) fs.writeFileSync(seenFile(file), "", { mode: 0o600 }); } catch {}
}

export function readJsonGuarded(file, fallback, { validate, label = path.basename(file) } = {}) {
  let raw;
  try {
    raw = fs.readFileSync(file, "utf8");
  } catch (e) {
    if (e.code !== "ENOENT") throw storeError(`${label} 讀不了（${e.code}），已拒絕，請看伺服器日誌`);
    if (corruptCopies(file).length) {
      console.error(`[easy-mcp] ${label} 先前損毀並已改名保留（${label}.corrupt-*），已拒絕。${guardedRecoveryHint(label)}`);
      throw storeError(`${label} 先前壞掉並已改名保留（${label}.corrupt-*），已拒絕；請人工確認後再處理`);
    }
    if (fs.existsSync(seenFile(file))) {
      console.error(`[easy-mcp] ${label} 不見了但存在 ${label}.seen 標記，已拒絕。${guardedRecoveryHint(label)}`);
      throw storeError(`${label} 不見了，但這台以前存過，已拒絕；請從備份還原`);
    }
    return typeof fallback === "function" ? fallback() : fallback;
  }
  let value, ok = true;
  try {
    value = JSON.parse(raw);
    if (validate && !validate(value)) ok = false;
  } catch {
    ok = false;
  }
  if (ok) return value;
  const kept = `${file}.corrupt-${new Date().toISOString().replace(/[:.]/g, "-")}`;
  try { fs.renameSync(file, kept); } catch {}
  console.error(`[easy-mcp] ${label} 內容損毀，已改名保留為 ${path.basename(kept)}；已拒絕，不會當成沒設定。${guardedRecoveryHint(label)}`);
  throw storeError(`${label} 壞掉了，已改名保留（${label}.corrupt-*），已拒絕；請人工確認後再處理`);
}

export function writeIfMissing(file, text) {
  if (exists(file)) return false;
  ensureDir(path.dirname(file));
  fs.writeFileSync(file, text);
  return true;
}

export function appendText(file, text) {
  fs.appendFileSync(file, text);
}

export function listDir(dir) {
  try { return fs.readdirSync(dir); } catch { return []; }
}

export function listSubdirs(dir) {
  try { return fs.readdirSync(dir, { withFileTypes: true }).filter((d) => !d.isFile()).map((d) => d.name); } catch { return []; }
}

export function isSymlink(file) {
  try { return fs.lstatSync(file).isSymbolicLink(); } catch { return false; }
}

function sleep(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

export function withLock(lockFile, fn) {
  const token = `${process.pid} ${Date.now()} ${Math.random()}`;
  const deadline = Date.now() + LIMITS.lockWaitMs;
  while (Date.now() < deadline) {
    if (tryAcquire(lockFile, token)) {
      try { return fn(); } finally { release(lockFile); }
    }
    sleep(100);
  }
  throw new Error(`Memory is locked by another process (${path.basename(lockFile)}). Try again shortly.`);
}

function tryAcquire(lockFile, token) {
  try {
    fs.writeFileSync(lockFile, token, { flag: "wx" });
    return true;
  } catch (e) {
    if (e.code !== "EEXIST") throw e;
  }
  let held = "", age = 0;
  try { held = fs.readFileSync(lockFile, "utf8"); age = Date.now() - fs.statSync(lockFile).mtimeMs; } catch {}
  if (held.trim() && age < LIMITS.staleLockMs) return false;
  fs.writeFileSync(lockFile, token);
  sleep(5);
  return readText(lockFile) === token;
}

function release(lockFile) {
  try { fs.rmSync(lockFile, { force: true }); } catch {
    try { fs.writeFileSync(lockFile, ""); } catch {}
  }
}
