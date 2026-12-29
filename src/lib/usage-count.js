import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export const usageCountFile = () => process.env.USAGE_COUNT_FILE
  || path.join(process.env.EASY_MCP_HOME || path.join(os.homedir(), ".easy-mcp"), "usage-count.json");

const FLUSH_MS = () => Math.max(100, Number(process.env.USAGE_FLUSH_MS) || 5000);
const empty = () => ({ since: new Date().toISOString().slice(0, 10), tools: {}, skills: {} });

const pending = new Map();
let timer = null;
let exitHooked = false;

function readDisk(file) {
  try {
    const d = JSON.parse(fs.readFileSync(file, "utf8"));
    return { since: d.since || empty().since, tools: d.tools || {}, skills: d.skills || {} };
  } catch { return empty(); }
}

function applyPending(d, p) {
  for (const kind of ["tools", "skills"]) {
    for (const [name, add] of Object.entries(p[kind])) {
      const row = d[kind][name] || { n: 0 };
      d[kind][name] = { n: row.n + add.n, last: add.last };
    }
  }
  return d;
}

export function readUsageCount(file = usageCountFile()) {
  const d = readDisk(file);
  const p = pending.get(file);
  return p ? applyPending(d, p) : d;
}

export function flushUsageCount(file) {
  const files = file ? [file] : [...pending.keys()];
  for (const f of files) {
    const p = pending.get(f);
    if (!p) continue;
    pending.delete(f);
    try {
      const d = applyPending(readDisk(f), p);
      fs.mkdirSync(path.dirname(f), { recursive: true });
      const tmp = `${f}.${process.pid}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(d));
      fs.renameSync(tmp, f);
    } catch {
      const q = pending.get(f);
      if (q) applyPending(p, q);
      pending.set(f, p);
    }
  }
  if (!pending.size && timer) { clearTimeout(timer); timer = null; }
}

function schedule() {
  if (!exitHooked) { exitHooked = true; process.on("exit", () => flushUsageCount()); }
  if (timer) return;
  timer = setTimeout(() => { timer = null; flushUsageCount(); if (pending.size) schedule(); }, FLUSH_MS());
  timer.unref?.();
}

export function recordUse(kind, name, file = usageCountFile()) {
  if (process.env.USAGE_COUNT === "off" || !["tools", "skills"].includes(kind) || !name) return;
  const key = String(name).slice(0, 80);
  let p = pending.get(file);
  if (!p) { p = { tools: {}, skills: {} }; pending.set(file, p); }
  const row = p[kind][key] || { n: 0 };
  p[kind][key] = { n: row.n + 1, last: new Date().toISOString().slice(0, 10) };
  schedule();
}
