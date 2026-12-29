import fs from "node:fs";
import path from "node:path";

const [, , tasksFile, outDir] = process.argv;
const LIMIT = 300, MODEL = "mlx-community/Qwen4-35B-A3B-4bit";
const tasks = new Map(JSON.parse(fs.readFileSync(tasksFile, "utf8")).filter((t) => t.kind === "handoff").map((t) => [t.id, t]));
const queue = fs.readdirSync(outDir).flatMap((ai) => fs.readdirSync(path.join(outDir, ai)).filter((f) => f.startsWith("handoff-")).map((f) => path.join(outDir, ai, f)))
  .map((file) => ({ file, run: JSON.parse(fs.readFileSync(file, "utf8")) })).filter(({ run }) => run.score === null && tasks.has(run.id));
const total = queue.length;

async function read(note, quiz) {
  const questions = quiz.map((q, i) => `${i + 1}. ${q.question}\n${q.options.map((o, j) => `${"ABCDE"[j]}) ${o}`).join("\n")}`).join("\n\n");
  const res = await fetch("http://127.0.0.1:18080/v1/chat/completions", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ model: MODEL, temperature: 0, max_tokens: 6000, messages: [{ role: "user", content: `You take over a project. This note is all you have:\n\n<note>\n${note}\n</note>\n\nAnswer each question from the note alone. If the note does not settle it, choose E. Reply with one line per question, like: 1. A\n\n${questions}` }] }) });
  const text = (await res.json()).choices[0].message.content.replace(/<think>[\s\S]*?<\/think>/, "");
  return new Map([...text.matchAll(/^\W*(\d+)[.):\s]+\W*([A-E])\b/gm)].map((m) => [Number(m[1]), m[2]]));
}

await Promise.all(Array.from({ length: 3 }, async () => {
  while (queue.length) {
    const { file, run } = queue.shift(), { quiz } = tasks.get(run.id);
    const picks = run.note ? await read([...run.note].slice(0, LIMIT).join(""), quiz) : new Map();
    if (run.note && picks.size < quiz.length) throw new Error(`reader skipped questions in ${file}`);
    const missed = quiz.flatMap((q, i) => (picks.get(i + 1) === q.answer ? [] : [`${q.question} ${picks.get(i + 1) ?? "-"}`]));
    fs.writeFileSync(file, JSON.stringify({ ...run, score: 1 - missed.length / quiz.length, missed }));
  }
}));
console.log(`read ${total} notes`);
