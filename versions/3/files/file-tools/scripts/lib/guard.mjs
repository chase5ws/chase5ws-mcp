import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const REPO = path.resolve(import.meta.dirname, "../../../../..");
const HOME_FOLDERS = ["Desktop", "Documents", "Downloads", "Pictures", "code"];
const SECRET_EXT = new Set(["pem", "key", "p8", "p12", "pfx", "ppk", "jks", "keystore", "keychain", "kdbx", "gpg", "asc", "env"]);
const SECRET_NAME = /(?<![a-z])(?:passwords?|passwd|passcodes?|tokens?|secrets?|credentials?|cookies?|api[-_ ]?keys?|private[-_ ]?keys?|access[-_ ]?keys?|id_(?:rsa|dsa|ecdsa|ed25519)|keychains?)(?![a-z])|密碼|密码|金鑰|密钥|私鑰|權杖|憑證/i;

export const IMAGE_INPUT = ["jpg", "jpeg", "png", "webp", "avif", "gif", "tif", "tiff", "svg", "svgz", "heic", "heif", "bmp"];
export const OFFICE_TYPES = ["doc", "docx", "odt", "rtf", "txt", "ppt", "pptx", "odp", "pps", "ppsx", "xls", "xlsx", "ods", "csv"];
const READABLE = new Set([...IMAGE_INPUT, ...OFFICE_TYPES, "pdf"]);

export function outputRoot(env = process.env) {
  if (env.EASY_MCP_OUTPUT_DIR) return env.EASY_MCP_OUTPUT_DIR;
  return fs.existsSync(path.join(REPO, "src", "config.js")) ? path.join(REPO, "output") : path.join(env.HOME || os.homedir(), "Downloads", "file-tools");
}

function real(file) {
  let at = path.resolve(file);
  const rest = [];
  for (;;) {
    let link = false;
    try { return path.join(fs.realpathSync(at), ...rest); } catch (e) {
      try { link = fs.lstatSync(at).isSymbolicLink(); } catch {}
      if (link || !["ENOENT", "ENOTDIR"].includes(e.code)) throw new Error(`Cannot resolve path: ${file}`);
    }
    if (path.dirname(at) === at) return path.join(at, ...rest);
    rest.unshift(path.basename(at));
    at = path.dirname(at);
  }
}

export function allowedRoots(env = process.env) {
  const home = env.HOME || os.homedir();
  const extra = (env.FILE_TOOLS_ROOTS || "").split(path.delimiter).filter((p) => path.isAbsolute(p));
  return [...new Set([outputRoot(env), ...HOME_FOLDERS.map((d) => path.join(home, d)), ...extra].map(real))];
}

const inside = (root, file) => file === root || file.startsWith(root.endsWith(path.sep) ? root : root + path.sep);

function hidden(parts) {
  return parts.some((p, i) => p.startsWith(".") && p !== ".worktrees" && !(p === ".claude" && parts[i + 1] === "worktrees"));
}

export function check(p, env = process.env) {
  const asked = path.isAbsolute(p) ? path.normalize(p) : path.resolve(outputRoot(env), p);
  const file = real(asked);
  const root = allowedRoots(env).filter((r) => inside(r, file)).sort((a, b) => b.length - a.length)[0];
  if (!root) throw new Error(`Folder not allowed: ${p}. Allowed: ${allowedRoots(env).join(", ")} (add more with FILE_TOOLS_ROOTS)`);
  for (const name of [asked, file]) {
    const parts = name === file ? path.relative(root, file).split(path.sep) : [path.basename(asked)];
    if (hidden(parts) || parts.some((x) => SECRET_NAME.test(x)) || SECRET_EXT.has(path.extname(name).slice(1).toLowerCase())) {
      throw new Error(`Refused: ${path.basename(p)} looks like a hidden, password, token or key file`);
    }
  }
  return { asked, file };
}

export function readable(p) {
  if (!p) throw new Error("input is required");
  const { file } = check(String(p));
  const ext = path.extname(file).slice(1).toLowerCase();
  if (!READABLE.has(ext)) throw new Error(`Unsupported type .${ext}. Only images, PDF and Office files can be read`);
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) throw new Error(`File not found: ${p}`);
  return file;
}

export function writable(p, ext) {
  const { asked } = check(String(p));
  const got = path.extname(asked).slice(1).toLowerCase();
  const same = { jpeg: "jpg", tif: "tiff" };
  if (ext && (same[got] || got) !== ext) throw new Error(`output must end in .${ext}`);
  return asked;
}
