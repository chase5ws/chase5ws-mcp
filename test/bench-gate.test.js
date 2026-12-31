import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { compare, pick } from "../bench/gate.mjs";

const bench = fileURLToPath(new URL("../bench/", import.meta.url));

test("the small test takes a fifth of each kind", () => {
  const tasks = ["a", "b"].flatMap((kind) => Array.from({ length: 10 }, (_, i) => ({ id: `${kind}${i}`, kind })));
  assert.deepEqual(pick(tasks).map((t) => t.id), ["a0", "a5", "b0", "b5"]);
});

test("each kind of task weighs the same and unscored runs are left out", () => {
  const run = (id, kind, version, score) => ({ ai: "x", id, kind, version, score });
  const runs = [run("a", "k", 6, 0), run("a", "k", 8, 1), run("b", "k", 6, 0), run("b", "k", 8, 1), run("c", "m", 6, 1), run("c", "m", 8, 0), run("d", "m", 6, null), run("d", "m", 8, 1)];
  assert.deepEqual(compare(runs, 6, 8), { pairs: 3, gain: 0 });
  assert.deepEqual(compare([], 6, 8), { pairs: 0, gain: null });
});

function exam(score, env = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "gate-"));
  fs.mkdirSync(path.join(root, "bench"));
  fs.mkdirSync(path.join(root, "src/web"), { recursive: true });
  fs.copyFileSync(path.join(bench, "all.sh"), path.join(root, "bench/all.sh"));
  fs.copyFileSync(path.join(bench, "gate.mjs"), path.join(root, "bench/gate.mjs"));
  fs.writeFileSync(path.join(root, "package.json"), '{"type":"module"}');
  fs.writeFileSync(path.join(root, "src/versions.js"), "export const versions = () => [4, 6, 8];");
  fs.writeFileSync(path.join(root, "src/web/server.js"), "setInterval(() => {}, 1000);");
  const put = (name, text) => fs.writeFileSync(path.join(root, "bench", name), text);
  put("quality.json", JSON.stringify(Array.from({ length: 10 }, (_, i) => ({ id: `q${i}`, kind: "quality" }))));
  put("prepare.py", "import sys\nopen(sys.argv[2], 'w').write('[]')\n");
  put("work.py", "import sys\nopen(sys.argv[3], 'w').write('[]')\n");
  for (const name of ["judge.mjs", "read.mjs"]) put(name, "");
  put("report.mjs", 'import fs from "node:fs"; fs.writeFileSync(process.argv[3], "done");');
  put("run.mjs", `import fs from "node:fs"; import path from "node:path";
const [, , ai, versions, tasks, out] = process.argv; const score = ${JSON.stringify(score)};
fs.mkdirSync(path.join(out, ai), { recursive: true });
for (const t of JSON.parse(fs.readFileSync(tasks))) for (const v of versions.split(",").map(Number)) if (score) fs.writeFileSync(path.join(out, ai, t.id + "-v" + v + "-0.json"), JSON.stringify({ ai, ...t, version: v, score: score[v] ?? 0 }));`);
  const work = path.join(root, "work");
  for (const repo of ["ClarifyCodeBench", "IFBench", "arctic-qa", "venv/bin"]) fs.mkdirSync(path.join(work, "src", repo), { recursive: true });
  fs.writeFileSync(path.join(work, "src/venv/bin/python"), "", { mode: 0o755 });
  const r = spawnSync("zsh", [path.join(root, "bench/all.sh"), work, "claude"], { encoding: "utf8", env: { ...process.env, BENCH_EXAM: "x", BENCH_FULL: "", ...env } });
  const count = (dir) => { try { return fs.readdirSync(path.join(work, dir, "claude")).length; } catch { return 0; } };
  const result = { status: r.status, out: r.stdout + r.stderr, small: count("small"), full: count("runs"), reported: fs.existsSync(path.join(root, "bench/results.json")) };
  fs.rmSync(root, { recursive: true, force: true });
  return result;
}

const zsh = (() => { try { execFileSync("zsh", ["-c", "true"]); return true; } catch { return false; } })();

test("no gain stops before the full exam", { skip: !zsh }, () => {
  const r = exam({ 6: 1, 8: 1 });
  assert.deepEqual([r.status, r.small, r.full, r.reported], [0, 4, 0, false], r.out);
});

test("a gain runs the full exam apart from the small one", { skip: !zsh }, () => {
  const r = exam({ 6: 0, 8: 1 });
  assert.deepEqual([r.status, r.small, r.full, r.reported], [0, 4, 40, true], r.out);
});

test("missing answers are an error, not a lack of gain", { skip: !zsh }, () => {
  const r = exam(null);
  assert.deepEqual([r.status, r.full, r.reported], [2, 0, false], r.out);
  assert.match(r.out, /incomplete/);
});

test("BENCH_FULL=1 skips the small test", { skip: !zsh }, () => {
  const r = exam({ 6: 1, 8: 1 }, { BENCH_FULL: "1" });
  assert.deepEqual([r.status, r.small, r.full, r.reported], [0, 0, 40, true], r.out);
});
