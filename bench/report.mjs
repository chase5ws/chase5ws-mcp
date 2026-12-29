import fs from "node:fs";
import path from "node:path";

const [, , outDir, target, day = new Date().toISOString().slice(0, 10)] = process.argv;
const PUBLIC = ["ask", "follow", "honest"], KINDS = [...PUBLIC, "handoff", "quality", "complete"], AREAS = ["sa", "oop", "security", "architecture", "thinking"];
const THINKING = { claude: "medium", "gemini-agy": "medium", qwen: "default" };
const READER = "Qwen4-35B-A3B-4bit", DRAWS = 4000;
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
const by = (list, key) => Map.groupBy(list, (x) => x[key]);

const combine = (part) => {
  const open = mean(PUBLIC.map((k) => part[k]));
  return { smart: mean([open, part.handoff, part.quality]), public: open, ...part };
};
const taskScores = (runs) => Object.fromEntries(KINDS.map((k) => [k, new Map([...by(runs.filter((r) => r.kind === k), "id")].map(([id, g]) => [id, mean(g.map((r) => r.score))]))]));
const areaScores = (runs) => Object.fromEntries(AREAS.map((a) => [a, mean(runs.filter((r) => r.kind === "quality" && r.id.startsWith(`${a}-`)).map((r) => r.score))]));
const summary = (scores) => combine(Object.fromEntries(KINDS.map((k) => [k, mean([...scores[k].values()])])));

function range(newer, older) {
  let seed = 7;
  const random = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
  const ids = Object.fromEntries(KINDS.map((k) => [k, [...newer[k].keys()]]));
  const draws = Array.from({ length: DRAWS }, () => combine(Object.fromEntries(KINDS.map((k) => [k, mean(ids[k].map(() => { const id = ids[k][Math.floor(random() * ids[k].length)]; return newer[k].get(id) - older[k].get(id); }))]))).smart).sort((a, b) => a - b);
  return [draws[Math.floor(DRAWS * 0.025)], draws[Math.floor(DRAWS * 0.975)]].map((x) => Number((x * 100).toFixed(1)));
}

const ais = fs.readdirSync(outDir).sort().map((ai) => {
  const all = fs.readdirSync(path.join(outDir, ai)).map((f) => JSON.parse(fs.readFileSync(path.join(outDir, ai, f), "utf8")));
  const versions = [...new Set(all.map((r) => r.version))].sort((a, b) => a - b).filter((v, i, all) => v === 0 || i >= all.length - 3);
  const runs = [...by(all.filter((r) => versions.includes(r.version)), "id").values()].flatMap((g) => [...by(g, "rep").values()].filter((x) => x.length === versions.length).flat());
  if (runs.some((r) => typeof r.score !== "number")) throw new Error(`${ai}: grade the runs first`);
  const scores = versions.map((v) => taskScores(runs.filter((r) => r.version === v)));
  return {
    ai, model: runs.find((r) => r.model)?.model, thinking: THINKING[ai], tasks: by(runs, "id").size, reader: READER,
    scores: versions.map((version, i) => ({ version, ...Object.fromEntries(Object.entries({ ...summary(scores[i]), ...areaScores(runs.filter((r) => r.version === version)) }).map(([k, x]) => [k, Math.round(x * 100)])), seconds: Math.round(mean(runs.filter((r) => r.version === version).map((r) => r.seconds))) })),
    ranges: Object.fromEntries(versions.slice(0, -1).map((v, i) => [v, range(scores.at(-1), scores[i])])),
  };
});
fs.writeFileSync(target, `${JSON.stringify({ day, ais }, null, 1)}\n`);
for (const a of ais) { console.log(a.ai, a.model, a.tasks, "tasks", JSON.stringify(a.ranges)); console.table(a.scores); }
