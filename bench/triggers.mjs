import fs from "node:fs";
import { spawn } from "node:child_process";
import { guestList } from "../src/guest.js";
import { currentVersion, withVersion } from "../src/versions.js";

const FLOOR = Number(process.env.TRIGGER_FLOOR || 95), GROUPS = 3, MODEL = process.env.BENCH_MODEL || "sonnet";
const VERSION = Number(process.argv[2]) || currentVersion();
const cases = JSON.parse(fs.readFileSync(new URL("./triggers.json", import.meta.url), "utf8"));
const groups = Array.from({ length: GROUPS }, (_, g) => cases.filter((_, i) => i % GROUPS === g));

function ask(group) {
  const prompt = `These skills exist:\n${withVersion(VERSION, guestList)}\n\nFor each user message pick the one skill that you would load first. Answer only with a JSON array of ${group.length} skill names, in order.\n\n${group.map((c, i) => `${i + 1}. ${c.prompt}`).join("\n")}`;
  return new Promise((resolve, reject) => {
    const run = spawn("claude", ["-p", "--model", MODEL, "--strict-mcp-config", "--setting-sources", "", "--tools", ""], { cwd: "/tmp" });
    let out = "";
    run.stdout.on("data", (d) => (out += d));
    run.on("error", reject);
    run.on("close", () => {
      try { resolve(JSON.parse(/\[[\s\S]*\]/.exec(out)[0])); } catch { reject(new Error(`no list in: ${out.slice(0, 200)}`)); }
    });
    run.stdin.end(prompt);
  });
}

const picks = await Promise.all(groups.map(ask));
picks.forEach((p, g) => { if (p.length !== groups[g].length) throw new Error(`group ${g + 1}: ${p.length} answers for ${groups[g].length} messages`); });
const rows = groups.flatMap((group, g) => group.map((c, i) => ({ ...c, got: picks[g][i] })));
const wrong = rows.filter((r) => r.got !== r.skill), share = Math.round(((rows.length - wrong.length) / rows.length) * 1000) / 10;
for (const r of wrong) console.log(`${r.skill} -> ${r.got}: ${r.prompt}`);
console.log(`${rows.length - wrong.length} of ${rows.length} right (${share}%)`);
if (share < FLOOR) process.exitCode = 1;
