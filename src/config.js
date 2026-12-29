import path from "node:path";
import { fileURLToPath } from "node:url";

export const PACKAGE_NAME = "trained-by-chase";
export const SERVER_NAME = "mcp-chase5ws";
export const VERSION = "3.1.0";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export const PATHS = {
  output: process.env.EASY_MCP_OUTPUT_DIR || path.join(ROOT, "output"),
  skills: path.join(ROOT, "skills"),
};

export const LIMITS = {
  maxEventBytes: 4000,
  lockWaitMs: 10_000,
  staleLockMs: 30_000,
};

export function skillDirs() {
  const extra = (process.env.EASY_MCP_SKILLS_DIR || "").split(path.delimiter).filter(Boolean);
  return [PATHS.skills, ...extra];
}
