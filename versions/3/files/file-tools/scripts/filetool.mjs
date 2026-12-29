#!/usr/bin/env node
import fs from "node:fs";

const TOOLS = {
  image_convert: ["image", "convertImage", "input to output width height fit quality background colors"],
  doc_to_pdf: ["office", "officeToPdf", "input output"],
  pdf_info: ["pdf", "pdfInfo", "input"],
  pdf_merge: ["pdf", "mergePdfs", "inputs output"],
  pdf_split: ["pdf", "splitPdf", "input ranges every outputDir"],
  pdf_organize: ["pdf", "organizePdf", "input output keep remove rotate rotatePages"],
  pdf_watermark: ["pdf", "watermarkPdf", "input output pages text image opacity angle size color layout scale"],
  pdf_stamp: ["pdf", "stampPdf", "input output items"],
  pdf_from_images: ["pdf", "imagesToPdf", "inputs output a4"],
  pdf_to_images: ["pdf", "pdfToImages", "input format dpi pages outputDir"],
  pdf_to_jpg: ["pdf", "pdfToJpg", "input dpi quality pages outputDir"],
};

const usage = () => `Usage: node filetool.mjs <tool> '<json>'   (or "-" to read the json from stdin)\n\n${Object.entries(TOOLS).map(([n, [, , keys]]) => `  ${n.padEnd(16)} ${keys}`).join("\n")}`;

async function main([name, json]) {
  if (!name || name === "--help" || name === "-h") { console.log(usage()); return; }
  if (!Object.hasOwn(TOOLS, name)) throw new Error(`Unknown tool: ${name}\n\n${usage()}`);
  const [file, fn, keys] = TOOLS[name];
  const args = JSON.parse(json === "-" ? fs.readFileSync(0, "utf8") : json || "{}");
  if (!args || typeof args !== "object" || Array.isArray(args)) throw new Error("arguments must be a JSON object");
  const unknown = Object.keys(args).filter((k) => !keys.split(" ").includes(k));
  if (unknown.length) throw new Error(`Unknown argument for ${name}: ${unknown.join(", ")}. Allowed: ${keys}`);
  let lib;
  try { lib = await import(`./lib/${file}.mjs`); } catch (e) {
    if (e.code !== "ERR_MODULE_NOT_FOUND") throw e;
    throw new Error(`${e.message.split("\n")[0]}\nInstall the packages first: npm install --prefix "${import.meta.dirname}"`);
  }
  console.log(JSON.stringify(await lib[fn](args), null, 2));
}

main(process.argv.slice(2)).catch((e) => { console.error(e.message); process.exitCode = 1; });
