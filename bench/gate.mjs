import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;

export const pick = (tasks, every = 5) => {
  const seen = {};
  return tasks.filter((t) => (seen[t.kind] = (seen[t.kind] ?? -1) + 1) % every === 0);
};

export function compare(runs, older, newer) {
  const old = new Map(runs.filter((r) => r.version === older).map((r) => [`${r.ai} ${r.id}`, r.score]));
  const kinds = {};
  let pairs = 0;
  for (const r of runs) {
    const before = old.get(`${r.ai} ${r.id}`);
    if (r.version !== newer || typeof r.score !== "number" || typeof before !== "number") continue;
    (kinds[r.kind] ||= []).push(r.score - before);
    pairs++;
  }
  return { pairs, gain: pairs ? mean(Object.values(kinds).map(mean)) : null };
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [, , command, a, b, c, d] = process.argv;
  if (command === "pick") fs.writeFileSync(b, JSON.stringify(pick(JSON.parse(fs.readFileSync(a, "utf8")))));
  else {
    const wanted = JSON.parse(fs.readFileSync(d, "utf8")).length;
    const ais = fs.existsSync(a) ? fs.readdirSync(a) : [];
    const runs = ais.flatMap((ai) => fs.readdirSync(path.join(a, ai)).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(fs.readFileSync(path.join(a, ai, f), "utf8"))));
    const { pairs, gain } = compare(runs, Number(b), Number(c));
    if (pairs < wanted * Math.max(ais.length, 1) * 0.8) {
      console.log(`small test incomplete: ${pairs} pairs; run it again with the same work folder`);
      process.exit(2);
    }
    console.log(`small test v${c} - v${b}: ${(gain * 100).toFixed(1)} points, ${pairs} pairs`);
    process.exit(gain > 0 ? 0 : 1);
  }
}
