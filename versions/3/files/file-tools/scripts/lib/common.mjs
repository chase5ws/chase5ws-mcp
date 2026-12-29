import fs from "node:fs";
import path from "node:path";
import { outputRoot, readable, writable } from "./guard.mjs";

export const stamp = () => new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
const safeName = (s) => s.replace(/[^\w.\-一-鿿]+/g, "_").slice(0, 80) || "file";

export const resolveInput = readable;

export function outputPath(output, { kind, base, ext }) {
  if (output) {
    const file = writable(output, ext);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    return file;
  }
  const dir = path.join(outputRoot(), "files", kind);
  fs.mkdirSync(dir, { recursive: true });
  return unique(path.join(dir, `${cleanBase(base)}-${stamp()}.${ext}`));
}

const cleanBase = (base) => safeName(path.parse(base).name.replace(/(^|-)\d{4}-\d\d-\d\d-\d\d-\d\d-\d\d(?=-|$)/g, "").replace(/^-+/, ""));

export function unique(file) {
  if (!fs.existsSync(file)) return file;
  const { dir, name, ext } = path.parse(file);
  for (let i = 2; ; i++) {
    const next = path.join(dir, `${name}-${i}${ext}`);
    if (!fs.existsSync(next)) return next;
  }
}

export function freshDir(parent, base, label) {
  const dir = unique(path.join(parent, `${cleanBase(base)}-${label}-${stamp()}`));
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function outputFolder(given, kind, base, label) {
  const dir = given ? writable(given) : freshDir(path.join(outputRoot(), "files", kind), base, label);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export const extOf = (file) => path.extname(file).slice(1).toLowerCase();

export function parsePages(spec, count) {
  if (spec === undefined || spec === null || String(spec).trim() === "" || spec === "all") return [...Array(count).keys()];
  const out = [];
  for (const part of String(spec).split(",").map((s) => s.trim()).filter(Boolean)) {
    const m = /^(\d*)\s*-\s*(\d*)$/.exec(part);
    const [a, b] = m ? [m[1] ? +m[1] : 1, m[2] ? +m[2] : count] : [+part, +part];
    if (!Number.isInteger(a) || !Number.isInteger(b) || a < 1 || b > count || a > b) throw new Error(`Bad page range "${part}" (the PDF has ${count} pages)`);
    for (let i = a; i <= b; i++) out.push(i - 1);
  }
  return out;
}

export const rel = (file) => {
  const r = path.relative(outputRoot(), file);
  return r.startsWith("..") ? file : r.split(path.sep).join("/");
};
