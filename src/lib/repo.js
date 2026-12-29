import fs from "node:fs";
import path from "node:path";
import { ROOT } from "../config.js";
import { ensureDir, readText, writeAtomic } from "./fs.js";
import { keepWebSave } from "./web-saves.js";

const API = "https://api.github.com";
const TIMEOUT_MS = 15_000;

export function githubTarget(env = process.env) {
  if (!env.GITHUB_TOKEN) return null;
  return { token: env.GITHUB_TOKEN, repo: env.GITHUB_REPO || "chase5ws/chase5ws-mcp", branch: env.GITHUB_BRANCH || "main" };
}

async function gh(target, method, rel, body) {
  const url = `${API}/repos/${target.repo}/contents/${rel.split("/").map(encodeURIComponent).join("/")}`
    + (method === "GET" ? `?ref=${encodeURIComponent(target.branch)}` : "");
  const res = await fetch(url, {
    method,
    headers: { authorization: `Bearer ${target.token}`, accept: "application/vnd.github+json", "user-agent": "easy-mcp", "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

export async function updateRepoFile(rel, transform, message, opts = {}) {
  const root = opts.repo ? opts.root : opts.root || ROOT;
  const file = root ? path.join(root, rel) : null;
  const base = githubTarget();
  const target = base && opts.repo ? { ...base, repo: opts.repo, branch: opts.branch || "main" } : base;
  if (!target) {
    if (!file) return { github: "off" };
    const old = readText(file);
    const next = transform(old);
    if (next === old) return { github: "unchanged" };
    ensureDir(path.dirname(file));
    writeAtomic(file, next);
    if (!opts.repo) keepWebSave(rel, old, next);
    return { github: "off" };
  }
  for (let attempt = 0; ; attempt++) {
    const cur = await gh(target, "GET", rel);
    if (cur.status !== 200 && cur.status !== 404) throw ghError(cur, "讀取");
    const text = cur.status === 200 ? Buffer.from(cur.data.content || "", "base64").toString("utf8") : null;
    const next = transform(text);
    if (next === text) { if (file && next != null && readText(file) !== next) { ensureDir(path.dirname(file)); writeAtomic(file, next); } return { github: "unchanged" }; }
    const put = await gh(target, "PUT", rel, {
      message, branch: target.branch, content: Buffer.from(next, "utf8").toString("base64"), ...(cur.data.sha ? { sha: cur.data.sha } : {}),
    });
    if ((put.status === 409 || put.status === 422) && attempt < 2) continue;
    if (put.status !== 200 && put.status !== 201) throw ghError(put, "寫入");
    if (file) { ensureDir(path.dirname(file)); writeAtomic(file, next); }
    return { github: "committed", commit: put.data.commit?.html_url };
  }
}

async function ghApi(target, method, apiPath, body) {
  const res = await fetch(`${API}/repos/${target.repo}/${apiPath}`, {
    method,
    headers: { authorization: `Bearer ${target.token}`, accept: "application/vnd.github+json", "user-agent": "easy-mcp", "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

export async function commitRepoFiles(changes, message) {
  changes = changes.filter((c) => c && c.rel);
  if (!changes.length) return { github: "unchanged" };
  const target = githubTarget();
  if (target) {
    const ok = (r, what, codes = [200, 201]) => { if (!codes.includes(r.status)) throw ghError(r, what); return r.data; };
    for (let attempt = 0; ; attempt++) {
      const ref = ok(await ghApi(target, "GET", `git/ref/heads/${encodeURIComponent(target.branch)}`), "讀取分支");
      const head = ref.object.sha;
      const base = ok(await ghApi(target, "GET", `git/commits/${head}`), "讀取 commit").tree.sha;
      const tree = [];
      for (const c of changes) {
        if (c.content == null) { tree.push({ path: c.rel, mode: "100644", type: "blob", sha: null }); continue; }
        const blob = ok(await ghApi(target, "POST", "git/blobs", { content: Buffer.from(c.content).toString("base64"), encoding: "base64" }), "上傳檔案");
        tree.push({ path: c.rel, mode: "100644", type: "blob", sha: blob.sha });
      }
      const newTree = ok(await ghApi(target, "POST", "git/trees", { base_tree: base, tree }), "建立檔案樹");
      if (newTree.sha === base) break;
      const commit = ok(await ghApi(target, "POST", "git/commits", { message, tree: newTree.sha, parents: [head] }), "建立 commit");
      const move = await ghApi(target, "PATCH", `git/refs/heads/${encodeURIComponent(target.branch)}`, { sha: commit.sha });
      if (move.status === 422 && attempt < 2) continue;
      ok(move, "更新分支");
      applyLocal(changes);
      return { github: "committed", commit: commit.html_url };
    }
    applyLocal(changes);
    return { github: "unchanged" };
  }
  applyLocal(changes);
  return { github: "off" };
}

function applyLocal(changes) {
  for (const c of changes) {
    const file = path.join(ROOT, c.rel);
    if (!file.startsWith(ROOT + path.sep)) continue;
    if (c.content == null) { fs.rmSync(file, { force: true }); continue; }
    ensureDir(path.dirname(file));
    fs.writeFileSync(file, c.content);
  }
}

function ghError(r, what) {
  const hint = r.status === 401 || r.status === 403 ? "（GITHUB_TOKEN 沒有這個 repo 的 Contents 寫入權限？）" : "";
  return Object.assign(new Error(`GitHub ${what}失敗 ${r.status}：${r.data?.message || ""}${hint}`), { status: 502 });
}

const queue = [];
let running = null;
const history = [];

export function saveStatus() {
  return { pending: queue.length + (running ? 1 : 0), running: running?.message || "", last: history[0] || null, errors: history.filter((h) => !h.ok).slice(0, 3) };
}

export async function savesIdle() {
  while (running || queue.length) await new Promise((r) => setTimeout(r, 10));
}

export function queueRepoFile(rel, transform, message, opts = {}) {
  const root = opts.repo ? opts.root : opts.root || ROOT;
  const file = root ? path.join(root, rel) : null;
  if (file) {
    const old = readText(file);
    const next = transform(old);
    if (next != null && next !== old) { ensureDir(path.dirname(file)); writeAtomic(file, next); if (!opts.repo && !githubTarget()) keepWebSave(rel, old, next); }
  }
  if (!githubTarget()) return { github: "off" };
  const key = `${opts.repo || "self"}:${rel}`;
  const waiting = queue.find((j) => j.key === key);
  if (waiting) {
    const first = waiting.transform;
    waiting.transform = (t) => { const mid = first(t); return transform(mid == null ? t : mid); };
    if (!waiting.message.includes(message) && waiting.message.length < 300) waiting.message += `；${message}`;
  } else queue.push({ key, rel, transform, message, opts });
  pump();
  return { github: "queued" };
}

async function pump() {
  if (running) return;
  while (queue.length) {
    running = queue.shift();
    try {
      const r = await updateRepoFile(running.rel, running.transform, running.message, running.opts);
      history.unshift({ at: new Date().toISOString(), ok: true, message: running.message, github: r.github, commit: r.commit });
    } catch (err) {
      history.unshift({ at: new Date().toISOString(), ok: false, message: running.message, error: err.message });
    }
    history.length = Math.min(history.length, 10);
  }
  running = null;
}
