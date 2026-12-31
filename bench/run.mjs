import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { score } from "./score.mjs";

const [, , ai, versionList, tasksFile, outDir, reps = "1", only = ""] = process.argv;
const versions = versionList.split(",").map(Number), base = process.env.BENCH_URL || "https://mcp.chase5ws.com";
const tasks = JSON.parse(fs.readFileSync(tasksFile, "utf8")).filter((t) => !only || only.split(",").some((x) => t.id.startsWith(x)));
const QWEN = "mlx-community/Qwen4-35B-A3B-4bit";
const LIMIT = /usage limit|hit your .{0,20}limit|exceeded your .{0,20}quota|RESOURCE_EXHAUSTED|quota.{0,20}exhausted|\b429\b/i;
const lines = (s) => s.split("\n").flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } });
const write = (file, data) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(data)); };

const AIS = {
  claude: {
    parallel: 6,
    command: (prompt, url, home, kind) => ["claude", ["-p", prompt, "--model", "sonnet", "--effort", "medium", "--output-format", "stream-json", "--verbose", "--strict-mcp-config", "--mcp-config", JSON.stringify({ mcpServers: url ? { chase: { type: "http", url } } : {} }), "--setting-sources", "", ...(kind === "human" ? ["--permission-mode", "acceptEdits", "--allowedTools", "mcp__chase", "--disallowedTools", "Bash,WebSearch,WebFetch"] : ["--allowedTools", "Bash,Read,Write,Edit,mcp__chase", "--disallowedTools", "WebSearch,WebFetch"])]],
    read(events) {
      const end = events.find((e) => e.type === "result") || {}, start = events.find((e) => e.subtype === "init") || {};
      return { text: end.result || "", model: start.model, connected: start.mcp_servers?.some((s) => s.name === "chase" && s.status === "connected"), tokens: end.usage?.output_tokens || 0 };
    },
  },
  "gemini-agy": {
    parallel: 6,
    command(prompt, url, home) {
      write(path.join(home, "config", "mcp_config.json"), { mcpServers: url ? { chase: { url } } : {} });
      return ["agy", [`--gemini_dir=${home}`, "--no-server", "--mode", "auto", "--model", "gemini-4-neon-medium", "--output-format", "stream-json", "--print", prompt]];
    },
    read(events) {
      const steps = events.map((e) => e.step_update).filter((s) => s?.state === "DONE");
      return { text: events.findLast((e) => e.result)?.result.response || "", model: "gemini-4-neon-medium", connected: null, tokens: steps.reduce((n, s) => n + (s.usage?.output_tokens || 0), 0) };
    },
  },
  qwen: {
    parallel: 2,
    command(prompt, url, home) {
      write(path.join(home, ".config/opencode/opencode.json"), {
        $schema: "https://opencode.ai/config.json", model: `local/${QWEN}`, small_model: `local/${QWEN}`, share: "disabled", enabled_providers: ["local"],
        provider: { local: { npm: "@ai-sdk/openai-compatible", name: "local", options: { baseURL: "http://127.0.0.1:18080/v1" }, models: { [QWEN]: { name: "qwen", tool_call: true, limit: { context: 131072, output: 16384 } } } } },
        permission: { external_directory: "deny", bash: { "*": "allow", "sudo *": "deny", "rm *": "deny", "git push*": "deny", "brew *": "deny", "launchctl *": "deny", "gh *": "deny" } },
        mcp: { servers: url ? { chase: { type: "remote", url } } : {} },
      });
      return ["opencode", ["run", "--standalone", "--auto", "--format", "json", prompt], { HOME: home }];
    },
    read(events) {
      return { text: events.filter((e) => e.type === "text").map((e) => e.part.text).join("\n"), model: "Qwen4-35B-A3B-4bit", connected: null, tokens: events.filter((e) => e.type === "step_finish").reduce((n, e) => n + (e.part.tokens?.output || 0), 0) };
    },
  },
};

const MADE = 60_000;
function readMade(dir) {
  const files = fs.readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile() && !/node_modules|\.git\//.test(e.parentPath)).map((e) => path.join(e.parentPath, e.name));
  return files.map((f) => `--- ${path.relative(dir, f)} ---\n${fs.readFileSync(f, "utf8")}`).join("\n").slice(0, MADE);
}

const tool = AIS[ai], parallel = Number(process.env.BENCH_PARALLEL) || tool.parallel, root = path.join(outDir, ai);
let stopped = false;

async function one({ task, version, rep }) {
  const file = path.join(root, `${task.id}-v${version}-${rep}.json`);
  if (fs.existsSync(file) || stopped) return;
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "bench-")), home = fs.mkdtempSync(path.join(os.tmpdir(), "bench-home-"));
  for (const [name, text] of Object.entries(task.files || {})) fs.writeFileSync(path.join(work, name), text);
  const [bin, args, extra] = tool.command(task.prompt, version ? `${base}/v${version}` : null, home, task.kind);
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(XDG_|OPENCODE)/.test(k)));
  const began = Date.now();
  let out = "", err = "", late = false;
  await new Promise((done) => {
    const child = spawn(bin, args, { cwd: work, env: { ...env, ...extra }, stdio: ["ignore", "pipe", "pipe"], detached: true });
    const timer = setTimeout(() => { late = true; try { process.kill(-child.pid, "SIGKILL"); } catch {} }, 600_000);
    child.stdout.on("data", (d) => { out += d; });
    child.stderr.on("data", (d) => { err += d; });
    child.on("error", (e) => { err += e.message; clearTimeout(timer); done(); });
    child.on("close", () => { clearTimeout(timer); done(); });
  });
  const seconds = (Date.now() - began) / 1000, got = tool.read(lines(out));
  if (!late && !got.text && !fs.existsSync(path.join(work, "solution.py"))) {
    if (LIMIT.test(out + err)) stopped = true;
    console.log("NO ANSWER", task.id, `v${version}`, (err || out).slice(-200).replace(/\s+/g, " "));
    return;
  }
  const solution = path.join(work, "solution.py"), code = fs.existsSync(solution) ? fs.readFileSync(solution, "utf8") : null;
  const made = task.kind === "human" ? readMade(work) : undefined;
  const result = await score(task, got.text, code, work);
  write(file, { ai, id: task.id, kind: task.kind, version, rep, seconds: +seconds.toFixed(1), late, ...got, ...result, made, skills: [...new Set([...out.matchAll(/skill_load.{0,300}?\\?"name\\?":\s*\\?"([a-z-]+)/g)].map((m) => m[1]).filter((n) => !n.startsWith("mcp")))], skill: /skill_load/.test(out.split("\n").filter((l) => /tool_use|tool_info|"tool"/.test(l)).join("\n")), code });
  console.log(task.id, `v${version}`, result.score, seconds.toFixed(0));
}

const queue = [];
for (let rep = 0; rep < Number(reps); rep++) for (const task of tasks) for (const version of versions) queue.push({ task, version, rep });
await Promise.all(Array.from({ length: parallel }, async () => { while (queue.length) await one(queue.shift()); }));
if (stopped) console.log("STOPPED: usage limit");
