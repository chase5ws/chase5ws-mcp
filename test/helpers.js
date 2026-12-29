import fs from "node:fs";
import fsp from "node:fs/promises";
import { syncBuiltinESMExports } from "node:module";
import os from "node:os";
import path from "node:path";

export function tempProject(files = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "easy-mcp-"));
  for (const [name, text] of Object.entries(files)) fs.writeFileSync(path.join(dir, name), text);
  return dir;
}

export const read = (dir, rel) => fs.readFileSync(path.join(dir, rel), "utf8");
export const list = (dir, rel) => fs.readdirSync(path.join(dir, rel));

export const REAL_HOME = os.userInfo().homedir;
export const GUARDED_DIRS = [".easy-usage", ".ai-desk", path.join(".local", "state")];

export function isolatedEnv(home = fs.mkdtempSync(path.join(os.tmpdir(), "easy-home-")), extra = {}) {
  const usage = path.join(home, ".easy-usage");
  const desk = path.join(home, ".ai-desk");
  return {
    HOME: home,
    EASY_MCP_HOME: path.join(home, ".easy-mcp"),
    EASY_USAGE_HOME: usage,
    EASY_USAGE_LATEST: path.join(usage, "latest.json"),
    AGY_PROBE_DIR: usage,
    NIGHT_AGY_PROBE: path.join(usage, "agy-probe.json"),
    NIGHT_USAGE_LATEST: path.join(usage, "latest.json"),
    COPILOT_QUOTA_FILE: path.join(usage, "copilot.json"),
    JARVIS_OVERRIDE_FILE: path.join(usage, "team-override.json"),
    AI_DESK_HOME: home,
    CREWDECK_TEAM_DIR: new URL("./fixtures/crewdeck/team", import.meta.url).pathname,
    AI_DESK_USAGE_FILE: path.join(usage, "latest.json"),
    AI_DESK_AGY_FILE: path.join(usage, "agy-probe.json"),
    AI_DESK_COPILOT_FILE: path.join(usage, "copilot.json"),
    AI_DESK_CONFIRM_FILE: path.join(desk, "confirm.json"),
    AI_DESK_LIFE_FILE: path.join(desk, "life.json"),
    AI_DESK_NOTIFY_STATE: path.join(desk, "notify-state.json"),
    AI_DESK_IDLE_CONFIG: path.join(desk, "idle.json"),
    AI_DESK_DISPLAYS_CONFIG: path.join(desk, "displays.json"),
    AI_DESK_BLANK_STATE: path.join(desk, "blank-state.json"),
    AI_DESK_LOCAL: "0",
    ...extra,
  };
}

let isolated = null;
export function isolateHome() {
  if (isolated) return isolated;
  const env = isolatedEnv();
  Object.assign(process.env, env);
  delete process.env.GITHUB_TOKEN;
  isolated = { home: env.HOME, env };
  return isolated;
}

export function guardedPath(p, home = REAL_HOME) {
  const s = path.resolve(String(p instanceof URL ? p.pathname : p));
  return GUARDED_DIRS.some((d) => s === path.join(home, d) || s.startsWith(path.join(home, d) + path.sep));
}

const SYNC = ["readFileSync", "existsSync", "statSync", "lstatSync", "readdirSync", "openSync", "accessSync", "writeFileSync", "mkdirSync"];
const ASYNC = ["readFile", "readdir", "stat", "lstat", "access", "open", "writeFile", "mkdir"];

export function watchRealHome(home = REAL_HOME) {
  const hits = [];
  const saved = [];
  const wrap = (obj, name) => {
    const orig = obj[name];
    if (typeof orig !== "function") return;
    saved.push([obj, name, orig]);
    obj[name] = function (p, ...rest) {
      if ((typeof p === "string" || p instanceof URL) && guardedPath(p, home)) hits.push(`${name} ${p}`);
      return orig.call(this, p, ...rest);
    };
  };
  for (const n of SYNC) wrap(fs, n);
  for (const n of ASYNC) wrap(fsp, n);
  syncBuiltinESMExports();
  return {
    hits,
    restore() {
      for (const [obj, name, orig] of saved) obj[name] = orig;
      syncBuiltinESMExports();
    },
  };
}
