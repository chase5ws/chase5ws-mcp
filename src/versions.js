import { AsyncLocalStorage } from "node:async_hooks";
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "./root.js";

const LIVE = path.join(ROOT, "skills"), OLD = path.join(ROOT, "versions");
const picked = new AsyncLocalStorage();

export const currentVersion = () => Number(fs.readFileSync(path.join(LIVE, "VERSION"), "utf8"));
export const versions = () => [...new Set([currentVersion(), ...fs.readdirSync(OLD).filter((n) => /^[1-9]\d*$/.test(n)).map(Number)])].sort((a, b) => a - b);
export const activeVersion = () => picked.getStore() ?? currentVersion();
export const versionPrefix = () => (picked.getStore() ? `/v${picked.getStore()}` : "");
export const skillsRoot = () => (activeVersion() === currentVersion() ? LIVE : path.join(OLD, String(activeVersion())));
export const withVersion = (n, fn) => (n ? picked.run(n, fn) : fn());

export function splitVersion(pathname) {
  const m = /^\/v?(\d{1,6})(?=\/|$)/i.exec(pathname);
  return m ? { version: Number(m[1]), path: pathname.slice(m[0].length) || "/" } : { version: null, path: pathname };
}
