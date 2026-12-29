import fs from "node:fs";
import path from "node:path";
import { PATHS, skillDirs } from "../config.js";
import { exists, listSubdirs, readParsed, readText, writeAtomic } from "../lib/fs.js";
import { clip, frontmatter } from "../lib/text.js";

const uniq = (list) => list.filter((x, i) => x && list.findIndex((y) => y.toLowerCase() === x.toLowerCase()) === i);
const splitList = (s) => String(s || "").split(",").map((x) => x.trim()).filter(Boolean);

function readmeRows(text) {
  const rows = new Map();
  for (const line of String(text || "").split(/\r?\n/)) {
    const cells = line.split("|").map((c) => c.trim());
    const id = /^`([^`]+)`/.exec(cells[1] || "");
    if (id && cells.length >= 5) rows.set(id[1], { tag: cells[2], what: cells[3] });
  }
  return rows;
}

export const USE_EN = { "AI 協作": "AI collaboration", "操控電腦": "Computer control", "寫程式": "Coding", "做素材": "Assets & media", "設計網站": "Web design", "做產品": "Product", "求職": "Job search", "研究": "Research", "資安": "Security", "社群": "Social", "檔案": "Files" };
const parseReadme = (text) => ({ meta: frontmatter(text), rows: readmeRows(text) });
const parseFrontmatter = (text) => (text === null ? null : frontmatter(text));

function setupOf(id, meta, prefix, auto) {
  const g = (k) => meta[prefix + k] || "";
  return g("check") || g("install") ? { id, check: g("check"), install: g("install"), note: g("setup_note"), auto: auto[id] !== false } : null;
}

function partsOf(meta, auto) {
  return Object.keys(meta).map((k) => /^part\.([a-z0-9_-]+)$/i.exec(k)?.[1]).filter(Boolean).map((id) => ({
    id, skills: splitList(meta[`part.${id}`]), entry: meta[`part.${id}.entry`] || "", aliases: splitList(meta[`part.${id}.aliases`]),
    setup: setupOf(id, meta, `part.${id}.`, auto), setupFor: splitList(meta[`part.${id}.setup_for`]),
  }));
}

const owns = (list, dir, name) => list.some((h) => h === dir || h === name);
const partFor = (cat, dir, name) => cat?.parts.find((p) => owns(p.skills, dir, name));

export function categories() {
  const out = [];
  const auto = autoInstall();
  for (const root of skillDirs()) {
    for (const dir of listSubdirs(root)) {
      const folder = path.join(root, dir);
      if (exists(path.join(folder, "SKILL.md")) || !exists(path.join(folder, "README.md"))) continue;
      const { meta, rows } = readParsed(path.join(folder, "README.md"), parseReadme);
      const keyword = meta.keyword || dir;
      const setup = setupOf(keyword, meta, "", auto);
      const parts = partsOf(meta, auto);
      out.push({ keyword, label: meta.label || "", summary: meta.summary || "", use: meta.use || "", aliases: splitList(meta.aliases), folder, rows,
        entry: meta.entry || "", hidden: splitList(meta.hidden), bundle: /^(true|yes|1)$/i.test(String(meta.bundle || "")),
        setup, setupFor: splitList(meta.setup_for), parts, setups: [setup, ...parts.map((p) => p.setup)].filter(Boolean) });
    }
  }
  return out;
}

export function skillEntries(cats = categories()) {
  const out = [];
  const when = whenMap();
  const add = (folder, dir, cat) => {
    const meta = readParsed(path.join(folder, "SKILL.md"), parseFrontmatter);
    if (!meta) return;
    const row = cat?.rows.get(dir) || cat?.rows.get(meta.name) || {};
    const hidden = Boolean(cat && owns(cat.hidden, dir, meta.name));
    const part = partFor(cat, dir, meta.name);
    const home = part || cat;
    out.push({ id: dir, name: meta.name || dir, description: meta.description || "", folder,
      keyword: cat?.keyword || "", label: cat?.label || "", summary: cat?.summary || "", use: meta.use || cat?.use || "", useEn: USE_EN[meta.use || cat?.use || ""] || meta.use || cat?.use || "", tag: row.tag || "", what: row.what || "",
      when: when[dir] || when[meta.name] || "", hidden, part: part?.id || "",
      setup: home?.setup && (!home.setupFor.length || owns(home.setupFor, dir, meta.name)) ? home.setup : null });
  };
  const byFolder = new Map(cats.map((c) => [c.folder, c]));
  for (const root of skillDirs()) {
    for (const dir of listSubdirs(root)) {
      const folder = path.join(root, dir);
      if (byFolder.has(folder)) for (const sub of listSubdirs(folder)) add(path.join(folder, sub), sub, byFolder.get(folder));
      else add(folder, dir, null);
    }
  }
  return out;
}

const sameWord = (word) => (k) => k.toLowerCase() === String(word).toLowerCase();
const partMatch = (cat, word) => cat.parts.find((p) => [p.id, ...p.aliases].some(sameWord(word)));
function matchesKeyword(cat, word) {
  return [cat.keyword, cat.label, ...cat.aliases].some(sameWord(word)) || Boolean(partMatch(cat, word));
}

export const WHEN_FILE = () => path.join(PATHS.skills, "WHEN.md");
const WHEN_ROW = /^\|\s*`([^`]+)`\s*\|([^|]*)\|/;
const WHEN_HEAD = "# 適用情境\n\n| Skill | 適用情境 |\n|---|---|\n";

export function whenIn(text) {
  const out = {};
  for (const line of String(text || "").split(/\r?\n/)) {
    const m = WHEN_ROW.exec(line.trim());
    if (m && m[2].trim()) out[m[1].trim()] = m[2].trim();
  }
  return out;
}
export function whenMap() {
  return { ...readParsed(WHEN_FILE(), whenIn) };
}

export function renderWhen(text, map) {
  const lines = String(text || WHEN_HEAD).replace(/\s+$/, "").split(/\r?\n/);
  const left = new Map(Object.entries(map));
  const line = (id, w) => `| \`${id}\` | ${w} |`;
  const out = [];
  let at = -1;
  for (const l of lines) {
    const m = WHEN_ROW.exec(l.trim());
    if (!m) { out.push(l); continue; }
    const id = m[1].trim();
    if (left.has(id)) { const w = String(left.get(id) || "").trim(); left.delete(id); if (w) out.push(line(id, w)); }
    else out.push(l);
    at = out.length;
  }
  if (at < 0) at = out.length;
  out.splice(at, 0, ...[...left].filter(([, w]) => String(w || "").trim()).map(([id, w]) => line(id, String(w).trim())));
  return out.join("\n") + "\n";
}

function checkWhen(when) {
  const w = String(when || "").replace(/\s+/g, " ").trim();
  if (/[|`]/.test(w)) throw new Error("適用情境不能有 | 或 `");
  return w;
}

export function editWhen(text, skill, when, { remove = false } = {}) {
  const id = findEntry(skill).id;
  const w = remove ? "" : checkWhen(when);
  if (!remove && !w) throw new Error("適用情境不能是空的（要刪掉請用 remove）");
  return renderWhen(text, { [id]: w });
}

export function setWhen(skill, when, { remove = false } = {}) {
  const id = findEntry(skill).id;
  writeAtomic(WHEN_FILE(), editWhen(readText(WHEN_FILE()), id, when, { remove }));
  return remove ? `Removed 適用情境 of ${id}.` : `${id}：${checkWhen(when)}`;
}

export function whenIndex({ fold = false } = {}) {
  const cats = categories();
  const all = skillEntries(cats).filter((s) => !s.hidden);
  const line = (s) => `- ${s.name}：${s.when || s.what || clip(s.description || "-", 120)}`;
  const blocks = cats.map((c) => {
    const { shown, folded } = groupSkills(c, all, fold);
    if (!shown.length) return "";
    const more = folded ? `\n  (${folded} more in this group, each with its 適用情境: skill_list { keyword: "${c.keyword}" })` : "";
    return `${c.keyword}${c.label ? `（${c.label}）` : ""}\n${shown.map(line).join("\n")}${more}`;
  }).filter(Boolean);
  const loose = all.filter((s) => !s.keyword).map(line);
  if (loose.length) blocks.push(`other\n${loose.join("\n")}`);
  return blocks.join("\n");
}

export function whenText(id, name) {
  const map = whenMap();
  return map[id] || map[name] || "";
}

export const ALWAYS_FILE = () => path.join(PATHS.skills, "ALWAYS.md");
const ALWAYS_ROW = /^-\s*`([^`]+)`/;
const ALWAYS_HEAD = "# 常駐 skill\n\n每個接上這個 MCP（或讀 /s 網址）的 AI，開始工作時都會先載入這些 skill。可以在網頁的 Skills 分頁切換，或直接改下面的清單。\n\n";

export function alwaysIn(text) {
  return String(text || "").split(/\r?\n/).map((l) => ALWAYS_ROW.exec(l.trim())?.[1].trim()).filter(Boolean);
}
export function alwaysOn() {
  const known = new Set(skillEntries().flatMap((s) => [s.id, s.name]));
  return readParsed(ALWAYS_FILE(), alwaysIn).filter((id) => known.has(id));
}
export function renderAlways(text, ids) {
  const lines = String(text || ALWAYS_HEAD).replace(/\s+$/, "").split(/\r?\n/);
  let at = lines.findIndex((l) => ALWAYS_ROW.test(l.trim()));
  const kept = lines.filter((l) => !ALWAYS_ROW.test(l.trim()));
  if (at < 0) { at = kept.length; if (kept[at - 1]?.trim()) kept.push(""), at++; }
  kept.splice(at, 0, ...ids.map((id) => `- \`${id}\``));
  return kept.join("\n") + "\n";
}

export const SITUATIONS_FILE = () => path.join(PATHS.skills, "SITUATIONS.md");
const SITUATION_ROW = /^\|([^|`]+)\|((?:\s*`[^`]+`\s*,?)+)\|/;

export function situationsIn(text) {
  const out = [];
  for (const line of String(text || "").split(/\r?\n/)) {
    const m = SITUATION_ROW.exec(line.trim());
    if (!m) continue;
    const words = m[1].split(/[、,，]/).map((w) => w.trim()).filter(Boolean);
    const skills = [...m[2].matchAll(/`([^`]+)`/g)].map((x) => x[1].trim());
    if (words.length && skills.length) out.push({ words, skills });
  }
  return out;
}
export function situations() {
  const known = new Set(skillEntries().flatMap((s) => [s.id, s.name]));
  return situationsIn(readText(SITUATIONS_FILE())).map((s) => ({ ...s, skills: s.skills.filter((id) => known.has(id)) })).filter((s) => s.skills.length);
}
const wordHit = (text, word) => /^[\x00-\x7f]+$/.test(word)
  ? new RegExp(`(^|[^a-z0-9])${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z0-9]|$)`, "i").test(text)
  : text.includes(word);
export function situationSkills(text) {
  const t = String(text || "");
  return uniq(situations().filter((s) => s.words.some((w) => wordHit(t, w))).flatMap((s) => s.skills));
}
export function situationIndex() {
  const rows = situations().map((s) => `${s.words.join("/")} → ${s.skills.join(" + ")}`).join("; ");
  return rows && `${rows} (few-line fix: skip the group)`;
}

export function cleanSettings({ always = [], when = {} } = {}) {
  const errors = [];
  const ok = (name) => { try { findSkill(name); return true; } catch { errors.push(`找不到 skill「${name}」`); return false; } };
  const ids = uniq((Array.isArray(always) ? always : []).map((x) => String(x || "").trim()).filter(Boolean)).filter(ok);
  const out = {};
  for (const [skill, text] of Object.entries(when && typeof when === "object" ? when : {})) {
    const name = String(skill || "").trim();
    if (!name || !ok(name)) continue;
    const w = String(text || "").replace(/\s+/g, " ").trim();
    if (/[|`]/.test(w)) { errors.push(`「${name}」的適用情境不能有 | 或 \``); continue; }
    out[findEntry(name).id] = w;
  }
  if (errors.length) throw Object.assign(new Error(errors.join("；")), { status: 400 });
  return { always: ids, when: out };
}

export const AUTOINSTALL_FILE = () => path.join(PATHS.skills, "AUTOINSTALL.md");
const AUTO_ROW = /^-\s*`([^`]+)`\s*:\s*(on|off)\b/i;
const AUTO_HEAD = "# 自動安裝開關\n\n會操控電腦軟體的分類（README 有 check / install 的）在 AI 載入時會先檢查電腦。on = 沒裝就自動安裝；off = 只告訴使用者指令、問過才裝。沒列到的分類預設 on。可以在網頁「工具 → 自動安裝」切換。\n\n";
export function autoInstallIn(text) {
  const map = {};
  for (const l of String(text || "").split(/\r?\n/)) { const r = AUTO_ROW.exec(l.trim()); if (r) map[r[1]] = r[2].toLowerCase() === "on"; }
  return map;
}
export function autoInstall() {
  return { ...readParsed(AUTOINSTALL_FILE(), autoInstallIn) };
}
export function renderAutoInstall(text, map) {
  const lines = String(text || AUTO_HEAD).replace(/\s+$/, "").split(/\r?\n/);
  let at = lines.findIndex((l) => AUTO_ROW.test(l.trim()));
  const kept = lines.filter((l) => !AUTO_ROW.test(l.trim()));
  if (at < 0) { at = kept.length; if (kept[at - 1]?.trim()) kept.push(""), at++; }
  kept.splice(at, 0, ...Object.keys(map).sort().map((k) => `- \`${k}\`: ${map[k] ? "on" : "off"}`));
  return kept.join("\n") + "\n";
}

export function setupBlock(setup) {
  if (!setup) return "";
  return [
    "<!-- setup -->",
    "## 先檢查這台電腦（自動安裝）",
    "This skill drives software on the user's own computer. Before anything else, in the user's shell:",
    setup.check ? `1. Check: \`${setup.check}\`` : "",
    setup.install ? (setup.auto === false
      ? `${setup.check ? "2" : "1"}. If that fails or the command is missing, do NOT install it yourself — the user switched auto-install off for this group. Show them the install command (\`${setup.install}\`) and install only if they say yes.`
      : `${setup.check ? "2" : "1"}. If that fails or the command is missing, install it now — the user set this skill up to install itself: \`${setup.install}\`, then run the check again.`) : "",
    setup.note ? `- ${setup.note}` : "",
    "- If there is no shell (a chat-only client), tell the user the install command instead.",
    "",
  ].filter((l) => l !== "").join("\n") + "\n\n---\n\n";
}

export function findSkill(name) {
  return findEntry(name).folder;
}

const RENAMED = { "check-all": "check-tool" };

export function findEntry(asked) {
  const all = skillEntries();
  const name = RENAMED[String(asked || "").trim().toLowerCase()] || asked;
  const hit = all.find((s) => s.id === name || s.name === name);
  if (hit) return hit;
  const low = String(name || "").trim().toLowerCase();
  const loose = all.find((s) => s.id.toLowerCase() === low || s.name.toLowerCase() === low);
  if (loose) return loose;
  const cats = categories();
  for (const c of cats) {
    const part = partMatch(c, name);
    if (!part) continue;
    const inPart = all.filter((s) => s.keyword === c.keyword && s.part === part.id);
    const shown = inPart.filter((s) => !s.hidden);
    const entry = part.entry && inPart.find((s) => s.id === part.entry || s.name === part.entry);
    if (entry) return entry;
    if (shown.length === 1) return shown[0];
    if (!shown.length && inPart.length === 1) return inPart[0];
    throw new Error(`"${name}" is the ${part.id} part of the ${c.keyword} category (${shown.map((s) => s.name).join(", ")}). Load one of these by name.`);
  }
  const cat = cats.find((c) => matchesKeyword(c, name));
  if (cat) {
    const inCat = all.filter((s) => s.keyword === cat.keyword && !s.hidden);
    const entry = cat.entry && inCat.find((s) => s.id === cat.entry || s.name === cat.entry);
    if (entry) return entry;
    if (inCat.length === 1) return inCat[0];
    throw new Error(`"${name}" is the ${cat.keyword} category (${inCat.map((s) => s.name).join(", ")}). Load one of these by name.`);
  }
  throw new Error(`Skill "${name}" not found here. Call skill_list to see the skills and when to use each.`);
}

function groupSkills(cat, all, fold) {
  const inCat = all.filter((s) => s.keyword === cat.keyword && !s.hidden);
  const entry = cat.entry && inCat.find((s) => s.id === cat.entry || s.name === cat.entry);
  if (!fold || !entry || inCat.length <= 8) return { shown: inCat, folded: 0 };
  return { shown: [entry], folded: inCat.length - 1 };
}

export function skillIndex() {
  const cats = categories();
  const all = skillEntries(cats);
  return cats.map((c) => {
    const { shown, folded } = groupSkills(c, all, true);
    const names = shown.map((s) => (s.tag ? `${s.name}(${s.tag})` : s.name));
    const more = folded ? ` (+${folded} more inside — skill_list { keyword: "${c.keyword}" } shows them)` : "";
    return `${c.keyword}/${uniq([c.label, ...c.aliases]).slice(0, 4).join("/")}: ${names.join(", ")}${more}`;
  }).join("\n");
}

export function listSkills({ keyword, detail } = {}) {
  const allCats = categories();
  let cats = allCats;
  if (keyword) {
    cats = cats.filter((c) => matchesKeyword(c, keyword));
    if (!cats.length) return `No category matches "${keyword}". Keywords: ${allCats.map((c) => c.keyword).join(", ")}.`;
  }
  const all = skillEntries(allCats);
  const row = (s) => {
    const learned = readText(path.join(s.folder, "LEARNED.md")) ? " (has lessons)" : "";
    const use = s.when ? `when: ${s.when}` : (s.what || clip(s.description || "-", 300));
    return `- ${s.name}${s.tag ? `（${s.tag}）` : ""}: ${use}${detail ? `\n  ${clip(s.description || s.what || "-", 300)}` : ""}${learned}`;
  };
  const blocks = cats.map((c) => {
    const entry = c.entry && all.find((s) => s.keyword === c.keyword && (s.id === c.entry || s.name === c.entry));
    const rows = all.filter((s) => s.keyword === c.keyword && !s.hidden).sort((a, b) => (b === entry) - (a === entry)).map(row);
    const more = uniq([...c.parts.map((p) => p.id), ...c.aliases]).filter((a) => a !== c.label);
    const also = more.length ? ` (also: ${more.join(", ")})` : "";
    return `## ${c.keyword}${c.label ? ` — ${c.label}` : ""}${also}${entry ? ` (entry: ${entry.name})` : ""}\n${rows.join("\n")}`;
  });
  if (!keyword) {
    const loose = all.filter((s) => !s.keyword && !s.hidden).map(row);
    if (loose.length) blocks.push(`## other\n${loose.join("\n")}`);
    const always = alwaysOn();
    if (always.length) blocks.push(`## Always-on (skills/ALWAYS.md)\n${always.join(", ")}`);
    const sit = situationIndex();
    if (sit) blocks.push(`## Situations (skills/SITUATIONS.md) — when these words show up, skill_load together\n${sit}`);
  }
  return blocks.length
    ? `Skills by keyword with 適用情境 (skills/WHEN.md) — when a task fits a skill's 適用情境, skill_load it right away and follow it; the user does not have to name it${detail ? "" : "; detail: true for full descriptions"}:\n\n${blocks.join("\n\n")}`
    : "No skills installed.";
}

export function loadSkill({ name, file }) {
  const skill = findEntry(name);
  const folder = skill.folder;
  const target = path.resolve(folder, file || "SKILL.md");
  if (!target.startsWith(folder + path.sep)) throw new Error("file must stay inside the skill folder");
  const text = readText(target);
  if (text === null) throw new Error(`Not found: ${path.relative(folder, target)}`);

  let lessons = "";
  if (!file) {
    const learned = readText(path.join(folder, "LEARNED.md"));
    if (learned) lessons = `\n\n---\n# Lessons learned with this skill (they win over the text above)\n${learned.trim()}`;
  }
  const extra = (fs.readdirSync(folder, { withFileTypes: true }) || [])
    .filter(e => !["SKILL.md", "LEARNED.md", "LICENSE", "LICENSE.txt"].includes(e.name) && !e.name.startsWith("."))
    .flatMap(e => {
      if (!e.isDirectory()) return [e.name];
      const inner = fs.readdirSync(path.join(folder, e.name), { withFileTypes: true }).filter(f => f.isFile() && !f.name.startsWith("."));
      return inner.length && inner.length <= 4 ? inner.map(f => `${e.name}/${f.name}`) : [`${e.name}/…`];
    }).slice(0, 12);
  const refs = extra.length ? `Other files: ${extra.join(", ")} — skill_load { name: "${name}", file: "<path>" }\n` : "";
  return `Skill folder: ${folder}\n${refs}\n`
    + (file ? "" : setupBlock(skill.setup)) + text.replaceAll("<skill-dir>", folder).replaceAll("${CLAUDE_SKILL_DIR}", folder) + lessons;
}
