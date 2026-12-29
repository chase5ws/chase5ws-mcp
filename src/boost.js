import path from "node:path";
import { PATHS } from "./config.js";
import { readText } from "./lib/fs.js";
import { skillEntries } from "./skills/registry.js";

const clean = (s) => String(s || "").replace(/\s+/g, " ").trim();

export const publicIds = () => [...String(readText(path.join(PATHS.skills, "PUBLIC.md")) || "").matchAll(/^- ([a-z0-9-]+)\s*$/gm)].map((m) => m[1]);
export function publicSkills() {
  const ids = new Set(publicIds());
  return skillEntries().filter((s) => ids.has(s.id));
}

const coreText = () => String(readText(path.join(PATHS.skills, "CORE.md")) || "");
const ROW = /^\|.*`[a-z0-9-]+`.*\|$/;

export function routes() {
  const ids = new Set(publicSkills().map((s) => s.id));
  return coreText().split("\n").filter((l) => ROW.test(l)).flatMap((l) => {
    const [task, skills] = l.split("|").slice(1, 3).map(clean);
    const names = [...skills.matchAll(/`([a-z0-9-]+)`/g)].map((m) => m[1]);
    return names.every((n) => ids.has(n)) ? [{ task, names, line: l }] : [];
  });
}

export function boostText() {
  const keep = new Set(routes().map((r) => r.line));
  return coreText().split("\n").filter((l) => !ROW.test(l) || keep.has(l)).join("\n").trim();
}
