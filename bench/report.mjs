import fs from "node:fs";
import path from "node:path";

const [, , outDir, habitDir, target, day = new Date().toISOString().slice(0, 10)] = process.argv;
const KINDS = ["ask", "follow", "honest"];
const mean = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : null);
const round = (n, d = 0) => (n === null ? null : Number(n.toFixed(d)));
const by = (list, key) => Map.groupBy(list, (x) => x[key]);

const summary = (runs) => {
  const kinds = Object.fromEntries(KINDS.map((k) => [k, mean([...by(runs.filter((r) => r.kind === k), "id").values()].map((g) => mean(g.map((r) => r.score))))]));
  return { total: mean(Object.values(kinds)), ...kinds };
};

function habits(ai, version) {
  const dir = path.join(habitDir, ai);
  if (!fs.existsSync(dir)) return {};
  const runs = fs.readdirSync(dir).map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"))).filter((r) => r.version === version);
  const rate = (name) => { const g = runs.filter((r) => r.id.startsWith(name)); return { rate: g.length ? round(100 * mean(g.map((r) => r.score))) : null, runs: g.length }; };
  const wait = rate("new-vague"), go = rate("new-clear");
  return { confirms: wait.rate, confirmRuns: wait.runs, clear: go.rate, clearRuns: go.runs };
}

function gap(newer, older) {
  const ids = KINDS.map((k) => [...new Set(newer.filter((r) => r.kind === k).map((r) => r.id))]);
  const side = (runs) => new Map([...by(runs, "id")].map(([id, g]) => [id, mean(g.map((r) => r.score))]));
  const a = side(newer), b = side(older), diffs = [];
  let seed = 7;
  const random = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 4000; i++) diffs.push(mean(ids.map((list) => mean(list.map(() => { const id = list[Math.floor(random() * list.length)]; return a.get(id) - b.get(id); })))));
  diffs.sort((x, y) => x - y);
  return [diffs[100], diffs[3899]].map((x) => round(x * 100));
}

const ais = fs.readdirSync(outDir).sort().map((ai) => {
  const all = fs.readdirSync(path.join(outDir, ai)).map((f) => JSON.parse(fs.readFileSync(path.join(outDir, ai, f), "utf8")));
  const versions = [...new Set(all.map((r) => r.version))].sort((a, b) => a - b).slice(-3);
  const need = versions.length, done = by(all.filter((r) => versions.includes(r.version)), "id");
  const runs = [...done.values()].flatMap((g) => [...by(g, "rep").values()].filter((x) => x.length === need).flat());
  const of = (v) => runs.filter((r) => r.version === v);
  const scores = versions.map((v) => {
    const mine = of(v), code = mine.filter((r) => r.code);
    return { version: v, ...Object.fromEntries(Object.entries(summary(mine)).map(([k, x]) => [k, round(x === null ? null : x * 100)])), seconds: round(mean(mine.map((r) => r.seconds))), comments: round(mean(code.map((r) => r.comments)), 1), asked: round(100 * mean(mine.filter((r) => r.kind === "ask").map((r) => r.asked ?? r.score))), runs: mine.length, ...habits(ai, v) };
  });
  return { ai, model: runs.find((r) => r.model)?.model, tasks: new Set(runs.map((r) => r.id)).size, scores, range: need > 1 ? gap(of(versions.at(-1)), of(versions.at(-2))) : null };
});
fs.writeFileSync(target, `${JSON.stringify({ day, ais }, null, 1)}\n`);
for (const a of ais) { console.log(a.ai, a.model, a.tasks, "tasks", "range", a.range); console.table(a.scores); }
