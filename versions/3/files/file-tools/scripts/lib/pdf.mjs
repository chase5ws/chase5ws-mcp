import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { PDFDocument, StandardFonts, degrees, rgb } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import sharp from "sharp";
import { extOf, outputFolder, outputPath, parsePages, resolveInput } from "./common.mjs";

const FONT_CANDIDATES = [
  process.env.EASY_MCP_FONT,
  "/usr/share/fonts/truetype/droid/DroidSansFallbackFull.ttf",
  "/System/Library/Fonts/Supplemental/Arial Unicode.ttf",
  "/Library/Fonts/Arial Unicode.ttf",
  "C:\\Windows\\Fonts\\msjh.ttf",
].filter(Boolean);

async function load(input) {
  const file = resolveInput(input);
  if (extOf(file) !== "pdf") throw new Error(`Not a PDF: ${input}`);
  return { file, doc: await PDFDocument.load(fs.readFileSync(file), { ignoreEncryption: true }) };
}

async function save(doc, file) {
  fs.writeFileSync(file, await doc.save());
  return { output: file, pages: doc.getPageCount(), bytes: fs.statSync(file).size };
}

const fontCache = new WeakMap();
const isAscii = (ch) => ch.codePointAt(0) < 0x7f;

async function fontsFor(doc, text) {
  const cache = fontCache.get(doc) || {};
  fontCache.set(doc, cache);
  cache.latin ||= await doc.embedFont(StandardFonts.Helvetica);
  if (!cache.unicode && [...text].some((ch) => !isAscii(ch) && ch !== "\n" && ch !== "\r")) {
    const file = FONT_CANDIDATES.find((f) => fs.existsSync(f));
    if (!file) throw new Error("No Unicode font found for non-English text. Set EASY_MCP_FONT to a .ttf/.otf file (not .ttc).");
    doc.registerFontkit(fontkit);
    cache.unicode = await doc.embedFont(fs.readFileSync(file), { subset: false });
  }
  return cache;
}

function runs(line, fonts) {
  const out = [];
  for (const ch of line) {
    const font = isAscii(ch) || !fonts.unicode ? fonts.latin : fonts.unicode;
    if (out.length && out.at(-1).font === font) out.at(-1).text += ch;
    else out.push({ font, text: ch });
  }
  return out;
}

const lineWidth = (line, fonts, size) => runs(line, fonts).reduce((w, r) => w + r.font.widthOfTextAtSize(r.text, size), 0);
const ascentOf = (fonts, size) => Math.max(...[fonts.latin, fonts.unicode].filter(Boolean).map((f) => f.heightAtSize(size, { descender: false })));

function drawLine(page, line, fonts, { x, y, size, angle = 0, ...style }) {
  const rad = (angle * Math.PI) / 180;
  for (const r of runs(line, fonts)) {
    page.drawText(r.text, { x, y, size, font: r.font, rotate: degrees(angle), ...style });
    const w = r.font.widthOfTextAtSize(r.text, size);
    x += w * Math.cos(rad);
    y += w * Math.sin(rad);
  }
}

function color(hex = "#000000") {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex).trim());
  if (!m) throw new Error(`color must look like #ff0000, got ${hex}`);
  const n = parseInt(m[1], 16);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

async function embedImage(doc, input) {
  const file = resolveInput(input);
  const ext = extOf(file);
  if (ext === "png") return doc.embedPng(fs.readFileSync(file));
  if (ext === "jpg" || ext === "jpeg") return doc.embedJpg(fs.readFileSync(file));
  return doc.embedPng(await sharp(fs.readFileSync(file), { density: 200 }).png().toBuffer());
}

function box(page) {
  const { x, y, width, height } = page.getCropBox();
  return { x, y, w: width, h: height };
}

export async function pdfInfo({ input }) {
  const { file, doc } = await load(input);
  const pages = doc.getPages().map((p, i) => {
    const b = box(p);
    return { page: i + 1, width: Math.round(b.w), height: Math.round(b.h), rotation: p.getRotation().angle };
  });
  return { file, pages: pages.length, title: doc.getTitle() || null, author: doc.getAuthor() || null, sizes: pages };
}

export async function mergePdfs({ inputs, output }) {
  if (!Array.isArray(inputs) || inputs.length < 2) throw new Error("inputs needs at least two PDFs");
  const out = await PDFDocument.create();
  for (const input of inputs) {
    const { doc } = await load(typeof input === "string" ? input : input.path);
    const idx = parsePages(typeof input === "string" ? "" : input.pages, doc.getPageCount());
    for (const p of await out.copyPages(doc, idx)) out.addPage(p);
  }
  const first = resolveInput(typeof inputs[0] === "string" ? inputs[0] : inputs[0].path);
  return save(out, outputPath(output, { kind: "pdf", base: path.parse(first).name + "-merged", ext: "pdf" }));
}

export async function splitPdf({ input, ranges, every, outputDir }) {
  const { file, doc } = await load(input);
  const count = doc.getPageCount();
  let groups;
  if (ranges?.length) groups = ranges.map((r) => ({ label: String(r).replace(/\s+/g, ""), idx: parsePages(r, count) }));
  else {
    const n = Math.max(1, Number(every) || 1);
    groups = [];
    for (let i = 0; i < count; i += n) groups.push({ label: n === 1 ? `${i + 1}` : `${i + 1}-${Math.min(i + n, count)}`, idx: [...Array(Math.min(n, count - i)).keys()].map((k) => i + k) });
  }
  const dir = outputFolder(outputDir, "pdf", file, "split");
  const files = [];
  for (const g of groups) {
    const out = await PDFDocument.create();
    for (const p of await out.copyPages(doc, g.idx)) out.addPage(p);
    const dest = path.join(dir, `p${g.label}.pdf`);
    fs.writeFileSync(dest, await out.save());
    files.push(dest);
  }
  return { outputDir: dir, files };
}

export async function organizePdf({ input, output, keep, remove, rotate, rotatePages }) {
  const { file, doc } = await load(input);
  const count = doc.getPageCount();
  let order = keep ? parsePages(keep, count) : [...Array(count).keys()];
  if (remove) { const drop = new Set(parsePages(remove, count)); order = order.filter((i) => !drop.has(i)); }
  if (!order.length) throw new Error("That would leave no pages");
  const turn = new Set(rotate ? parsePages(rotatePages, count) : []);
  const out = await PDFDocument.create();
  const copied = await out.copyPages(doc, order);
  copied.forEach((p, k) => {
    if (turn.has(order[k])) p.setRotation(degrees((p.getRotation().angle + Number(rotate) + 360) % 360));
    out.addPage(p);
  });
  return save(out, outputPath(output, { kind: "pdf", base: path.parse(file).name + "-edited", ext: "pdf" }));
}

export async function watermarkPdf({ input, output, text, image, opacity = 0.2, angle = 45, size, color: hex = "#888888", layout = "center", pages, scale = 0.5 }) {
  if (!text && !image) throw new Error("Give text or image");
  const { file, doc } = await load(input);
  const fonts = text ? await fontsFor(doc, text) : null;
  const img = image ? await embedImage(doc, image) : null;
  for (const i of parsePages(pages, doc.getPageCount())) {
    const page = doc.getPage(i);
    const b = box(page);
    const spots = layout === "tile"
      ? [0.2, 0.5, 0.8].flatMap((fy) => [0.25, 0.75].map((fx) => [fx, fy]))
      : [[0.5, 0.5]];
    for (const [fx, fy] of spots) {
      const cx = b.x + b.w * fx, cy = b.y + b.h * fy;
      const rad = (Number(angle) * Math.PI) / 180;
      if (fonts) {
        const fit = (layout === "tile" ? 0.35 : 0.75) * Math.hypot(b.w, b.h) / lineWidth(text, fonts, 1);
        const fs_ = size || Math.min(Math.min(b.w, b.h) / (layout === "tile" ? 14 : 8), fit);
        const tw = lineWidth(text, fonts, fs_);
        const th = ascentOf(fonts, fs_);
        const x = cx - (tw / 2) * Math.cos(rad) + (th / 2) * Math.sin(rad);
        const y = cy - (tw / 2) * Math.sin(rad) - (th / 2) * Math.cos(rad);
        drawLine(page, text, fonts, { x, y, size: fs_, angle: Number(angle), color: color(hex), opacity: Number(opacity) });
      } else {
        const w = b.w * Number(scale) * (layout === "tile" ? 0.4 : 1);
        const h = (img.height / img.width) * w;
        page.drawImage(img, { x: cx - w / 2, y: cy - h / 2, width: w, height: h, opacity: Number(opacity) });
      }
    }
  }
  return save(doc, outputPath(output, { kind: "pdf", base: path.parse(file).name + "-watermark", ext: "pdf" }));
}

export async function stampPdf({ input, output, items }) {
  if (!Array.isArray(items) || !items.length) throw new Error("items is empty");
  const { file, doc } = await load(input);
  const count = doc.getPageCount();
  for (const it of items) {
    const pageNo = Number(it.page || 1);
    if (pageNo < 1 || pageNo > count) throw new Error(`page ${pageNo} does not exist (the PDF has ${count})`);
    const page = doc.getPage(pageNo - 1);
    const b = box(page);
    const left = b.x + b.w * Number(it.x || 0);
    const top = b.y + b.h * (1 - Number(it.y || 0));
    const opacity = it.opacity === undefined ? 1 : Number(it.opacity);
    if (it.type === "image") {
      const img = await embedImage(doc, it.path);
      const w = b.w * Number(it.width || 0.25);
      const h = it.height ? b.h * Number(it.height) : (img.height / img.width) * w;
      page.drawImage(img, { x: left, y: top - h, width: w, height: h, opacity });
    } else {
      const text = String(it.text ?? "");
      if (!text) continue;
      const size = Number(it.size || 14);
      const fonts = await fontsFor(doc, text);
      const ascent = ascentOf(fonts, size);
      text.split(/\r?\n/).forEach((line, k) => {
        drawLine(page, line, fonts, { x: left, y: top - ascent - k * size * 1.25, size, color: color(it.color), opacity });
      });
    }
  }
  return save(doc, outputPath(output, { kind: "pdf", base: path.parse(file).name + "-edited", ext: "pdf" }));
}

export async function imagesToPdf({ inputs, output, a4 = false }) {
  if (!Array.isArray(inputs) || !inputs.length) throw new Error("inputs is empty");
  const doc = await PDFDocument.create();
  for (const input of inputs) {
    const img = await embedImage(doc, input);
    if (a4) {
      const [W, H] = [595.28, 841.89];
      const s = Math.min((W - 40) / img.width, (H - 40) / img.height, 1);
      const page = doc.addPage([W, H]);
      page.drawImage(img, { x: (W - img.width * s) / 2, y: (H - img.height * s) / 2, width: img.width * s, height: img.height * s });
    } else {
      doc.addPage([img.width, img.height]).drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
    }
  }
  return save(doc, outputPath(output, { kind: "pdf", base: path.parse(resolveInput(inputs[0])).name, ext: "pdf" }));
}

export async function pdfToJpg({ input, dpi = 150, quality = 85, pages, outputDir }) {
  return pdfToImages({ input, format: "jpg", dpi, quality, pages, outputDir, suffix: "jpg" });
}

export function pdfToImages({ input, format = "png", dpi = 110, quality, pages, outputDir, suffix = "pages" }) {
  const file = resolveInput(input);
  if (extOf(file) !== "pdf") throw new Error(`Not a PDF: ${input}`);
  const dir = outputFolder(outputDir, "images", file, suffix);
  const args = [format === "jpg" ? "-jpeg" : "-png", "-r", String(Math.min(Math.max(Number(dpi) || 110, 30), 400))];
  if (format === "jpg" && quality != null) args.push("-jpegopt", `quality=${Math.min(Math.max(Math.round(Number(quality)) || 85, 1), 100)}`);
  const m = pages ? /^(\d+)(?:-(\d+))?$/.exec(String(pages).trim()) : null;
  if (pages && !m) throw new Error('pages for images must be one range like "2" or "1-5"');
  if (m) args.push("-f", m[1], "-l", m[2] || m[1]);
  args.push(file, path.join(dir, "page"));
  return new Promise((resolve, reject) => {
    const c = spawn(process.env.PDFTOPPM_BIN || "pdftoppm", args);
    let err = "";
    c.stderr.on("data", (d) => (err += d));
    c.on("error", (e) => reject(new Error(e.code === "ENOENT" ? "pdftoppm not found — install poppler-utils (brew install poppler)" : e.message)));
    c.on("close", (code) => code === 0
      ? resolve({ outputDir: dir, files: fs.readdirSync(dir).sort().map((f) => path.join(dir, f)) })
      : reject(new Error(err || `pdftoppm exit ${code}`)));
  });
}
