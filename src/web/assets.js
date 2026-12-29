import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { etagOf } from "./limits.js";

export const PAGE = path.join(path.dirname(fileURLToPath(import.meta.url)), "page.html");
export const ICON_FILES = [
  "favicon.png", "favicon.svg", "favicon.ico", "favicon-16x16.png", "favicon-32x32.png", "apple-touch-icon.png",
  "android-chrome-192x192.png", "android-chrome-512x512.png", "site.webmanifest",
];
export const ICONS = Object.fromEntries(ICON_FILES.map((f) => ["/" + f, f]));
export const ICON_TYPES = { ".png": "image/png", ".svg": "image/svg+xml", ".ico": "image/x-icon", ".webmanifest": "application/manifest+json" };
export const BRAND_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "assets", "brand");
export const brandManifest = () => { try { return JSON.parse(fs.readFileSync(path.join(BRAND_DIR, "manifest.json"), "utf8")); } catch { return []; } };
const iconCache = new Map();
export const WEB_DIR = path.dirname(PAGE);
export const ASSET_FILES = [...ICON_FILES];
export const ASSET_V_MARK = "__ASSET_V__";
let assetCache = { sig: "", v: "" };
export function assetVersion(dir = WEB_DIR, files = ASSET_FILES) {
  const stats = files.map((f) => { try { const st = fs.statSync(path.join(dir, f)); return `${f}:${st.size}:${st.mtimeMs}`; } catch { return `${f}:-`; } });
  const sig = `${dir}|${stats.join("|")}`;
  if (sig === assetCache.sig) return assetCache.v;
  const hash = crypto.createHash("sha256");
  for (const f of files) { hash.update(f); try { hash.update(fs.readFileSync(path.join(dir, f))); } catch {} }
  assetCache = { sig, v: hash.digest("hex").slice(0, 12) };
  return assetCache.v;
}
let pageCache = { key: "", data: null, etag: "" };
export function pageData() {
  const v = assetVersion();
  const key = `${fs.statSync(PAGE).mtimeMs}:${v}`;
  if (key !== pageCache.key) {
    const data = Buffer.from(fs.readFileSync(PAGE, "utf8").replaceAll(ASSET_V_MARK, v));
    pageCache = { key, data, etag: etagOf(data) };
  }
  return pageCache;
}
export function iconData(name) {
  const file = path.join(WEB_DIR, name);
  const mtime = fs.statSync(file).mtimeMs;
  const hit = iconCache.get(name);
  if (hit && hit.mtime === mtime) return hit;
  const data = fs.readFileSync(file);
  const entry = { data, etag: etagOf(data), mtime };
  iconCache.set(name, entry);
  return entry;
}
