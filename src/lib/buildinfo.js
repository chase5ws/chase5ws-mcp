import { execFileSync } from "node:child_process";
import { ROOT } from "../config.js";
import { githubTarget } from "./repo.js";

let cached = null;

const git = (...args) => { try { return execFileSync("git", args, { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 3000 }).trim(); } catch { return ""; } };

async function countOnGitHub(target, sha) {
  try {
    const res = await fetch(`https://api.github.com/repos/${target.repo}/commits?sha=${encodeURIComponent(sha)}&per_page=1`, {
      headers: { authorization: `Bearer ${target.token}`, accept: "application/vnd.github+json", "user-agent": "easy-mcp" }, signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const last = /[?&]page=(\d+)>;\s*rel="last"/.exec(res.headers.get("link") || "");
    return last ? Number(last[1]) : 1;
  } catch { return null; }
}

export async function commitInfo(env = process.env) {
  if (cached) return cached;
  const sha = env.RAILWAY_GIT_COMMIT_SHA || env.SOURCE_COMMIT || git("rev-parse", "HEAD") || null;
  let count = Number(git("rev-list", "--count", "HEAD")) || null;
  const target = githubTarget(env);
  if (!count && sha && target) count = await countOnGitHub(target, sha);
  const repo = target?.repo || env.GITHUB_REPO || "chase5ws/chase5ws-mcp";
  cached = { sha, short: sha ? sha.slice(0, 7) : null, count, url: sha ? `https://github.com/${repo}/commit/${sha}` : null };
  return cached;
}
