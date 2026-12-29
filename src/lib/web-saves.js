import fs from "node:fs";
import path from "node:path";
import { ROOT } from "../config.js";
import { ensureDir, readText, writeAtomic, writeJsonAtomic } from "./fs.js";

export const WEB_SAVED_FILES = ["skills/WHEN.md", "skills/ALWAYS.md", "skills/AUTOINSTALL.md"];
const ROW_KEY = /^(?:\||-)\s*`([^`]+)`/;

export function webSavesDir(env = process.env) {
  if (env.EASY_MCP_WEB_SAVES) return env.EASY_MCP_WEB_SAVES;
  return env.EASY_MCP_MEMORY_ROOT && env.EASY_MCP_HOME ? path.join(env.EASY_MCP_MEMORY_ROOT, "web-saves") : "";
}

const recordFile = (dir, rel) => path.join(dir, `${rel.replaceAll("/", "__")}.json`);

function readRecord(dir, rel) {
  const text = readText(recordFile(dir, rel));
  if (text === null) return null;
  const r = JSON.parse(text);
  if (typeof r?.base !== "string" || typeof r?.text !== "string") throw new Error("格式不對");
  return r;
}

export function mergeRows(base, saved, current) {
  const count = (text) => {
    const m = new Map();
    for (const l of text.split("\n")) m.set(l, (m.get(l) || 0) + 1);
    return m;
  };
  const before = count(base), after = count(saved);
  const rows = saved.split("\n");
  const savedRow = new Map(rows.map((l) => [ROW_KEY.exec(l)?.[1], l]));
  const out = current.split("\n");
  for (const [line, n] of before) {
    const key = ROW_KEY.exec(line)?.[1];
    if (!key) continue;
    for (let i = n - (after.get(line) || 0); i > 0; i--) {
      const at = out.indexOf(line);
      if (at < 0) continue;
      const next = savedRow.get(key);
      if (next && !out.includes(next)) out[at] = next; else out.splice(at, 1);
    }
  }
  rows.forEach((line, i) => {
    const key = ROW_KEY.exec(line)?.[1];
    if (!key || before.has(line) || out.includes(line)) return;
    const mine = out.findIndex((l) => ROW_KEY.exec(l)?.[1] === key);
    if (mine >= 0) { out[mine] = line; return; }
    let at = -1;
    for (let j = i - 1; j >= 0 && at < 0; j--) if (rows[j].trim()) at = out.lastIndexOf(rows[j]);
    if (at < 0) for (let j = out.length - 1; j >= 0 && at < 0; j--) if (ROW_KEY.test(out[j])) at = j;
    if (at < 0) { while (out.length && !out.at(-1).trim()) out.pop(); out.push(line, ""); } else out.splice(at + 1, 0, line);
  });
  return out.join("\n");
}

export function keepWebSave(rel, before, text, { env = process.env, now = Date.now() } = {}) {
  const dir = webSavesDir(env);
  if (!dir || !WEB_SAVED_FILES.includes(rel) || text === null || text === before) return false;
  let old = null;
  try { old = readRecord(dir, rel); } catch { fs.renameSync(recordFile(dir, rel), `${recordFile(dir, rel)}.corrupt-${now}`); }
  ensureDir(dir);
  writeJsonAtomic(recordFile(dir, rel), { rel, at: new Date(now).toISOString(), base: old ? old.base : before ?? "", text });
  return true;
}

export function restoreWebSaves({ env = process.env, root = ROOT, log = console.log } = {}) {
  const dir = webSavesDir(env);
  if (!dir) return [];
  const restored = [];
  for (const rel of WEB_SAVED_FILES) {
    try {
      const saved = readRecord(dir, rel);
      const file = path.join(root, rel);
      const current = readText(file) ?? "";
      if (!saved || saved.text === current) continue;
      const text = current === saved.base ? saved.text : mergeRows(saved.base, saved.text, current);
      if (text !== current) writeAtomic(file, text);
      writeJsonAtomic(recordFile(dir, rel), { ...saved, base: current, text });
      restored.push(rel);
    } catch (e) {
      log(`網頁存檔 ${rel} 套不回去，先用 repo 的版本，存檔原封不動：${e.message}`);
    }
  }
  if (restored.length) log(`已套回網頁存檔：${restored.join("、")}`);
  return restored;
}
