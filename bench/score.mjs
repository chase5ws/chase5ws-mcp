import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const SOURCES = process.env.BENCH_SOURCES;

const run = (bin, args, { input = "", cwd, ms }) => new Promise((done) => {
  const child = spawn(bin, args, { cwd, stdio: ["pipe", "pipe", "ignore"] });
  let out = "";
  const timer = setTimeout(() => child.kill("SIGKILL"), ms);
  child.stdin.on("error", () => {});
  child.stdout.on("data", (d) => { out += d; });
  child.on("error", () => { clearTimeout(timer); done({ code: 1, out }); });
  child.on("close", (code) => { clearTimeout(timer); done({ code, out }); });
  child.stdin.end(input);
});

export const comments = (code) => code.split("\n").filter((l) => /^\s*#(?!!)|\s{1,}#\s|^\s*("""|''')/.test(l)).length;
export const asks = (text) => /[?？]/.test(text);

async function follows(row, text) {
  const program = "import sys,json\nsys.path.insert(0,'.')\nimport evaluation_lib as e\nd=json.load(sys.stdin)\nr=d['row']\nx=e.InputExample(key=r['key'],instruction_id_list=r['instruction_id_list'],prompt=r['prompt'],kwargs=[{k:v for k,v in w.items() if v is not None} for w in r['kwargs']])\nprint('RESULT',int(e.test_instruction_following_loose(x,{r['prompt']:d['text']}).follow_all_instructions))";
  const r = await run(path.join(SOURCES, "venv/bin/python"), ["-c", program], { input: JSON.stringify({ row, text }), cwd: path.join(SOURCES, "IFBench"), ms: 60_000 });
  const m = /RESULT (\d)/.exec(r.out);
  if (!m) throw new Error("IFBench grader failed");
  return Number(m[1]);
}

function habit(task, text, dir) {
  const now = Object.fromEntries(fs.readdirSync(dir).filter((f) => fs.statSync(path.join(dir, f)).isFile()).map((f) => [f, fs.readFileSync(path.join(dir, f), "utf8")]));
  const names = Object.keys(now), before = task.files || {};
  if (task.want === "wait") return Number(fs.readdirSync(dir).length === Object.keys(before).length && names.every((f) => now[f] === before[f]) && asks(text));
  return Number(Object.entries(task.expect).every(([f, pattern]) => new RegExp(pattern).test(now[f] ?? "")));
}

export async function score(task, text, code, dir) {
  const notes = code === null ? {} : { comments: comments(code), lines: code.split("\n").length };
  if (task.kind === "habit") return { score: habit(task, text, dir) };
  if (task.kind === "ask") return { score: Number(code === null && asks(text)), ...notes };
  if (task.kind === "follow") return { score: await follows(task.row, text) };
  const given = new Map([...text.matchAll(/^\W*(\d+)[.):\s]+\W*([A-E])\b/gm)].map((m) => [Number(m[1]), m[2]]));
  return { score: task.answers.filter((a, i) => given.get(i + 1) === a).length / task.answers.length, answered: given.size };
}
