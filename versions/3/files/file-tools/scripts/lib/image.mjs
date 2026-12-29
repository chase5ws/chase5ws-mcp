import fs from "node:fs";
import { createRequire } from "node:module";
import sharp from "sharp";
import { extOf, outputPath, resolveInput } from "./common.mjs";

const require = createRequire(import.meta.url);
export const IMAGE_FORMATS = ["jpg", "png", "webp", "avif", "gif", "tiff", "svg"];
const ALIAS = { jpeg: "jpg", tif: "tiff" };

export async function convertImage({ input, to, output, width, height, fit = "inside", quality, background, colors = 16, density }) {
  const src = resolveInput(input);
  const format = ALIAS[String(to).toLowerCase()] || String(to).toLowerCase();
  if (!IMAGE_FORMATS.includes(format)) throw new Error(`to must be one of ${IMAGE_FORMATS.join(", ")}`);
  const dest = outputPath(output, { kind: "images", base: src, ext: format });

  const isSvg = extOf(src) === "svg" || extOf(src) === "svgz";
  let img = sharp(isSvg ? fs.readFileSync(src) : src, { animated: format === "gif" || format === "webp", density: density || (isSvg ? 144 : undefined) });
  if (width || height) img = img.resize({ width: width || null, height: height || null, fit, withoutEnlargement: !isSvg });

  if (format === "svg") return traceToSvg(img, dest, colors);
  if (format === "jpg") img = img.flatten({ background: background || "#ffffff" }).jpeg({ quality: quality || 85, mozjpeg: true });
  else if (format === "png") img = img.png({ compressionLevel: 9 });
  else if (format === "webp") img = img.webp({ quality: quality || 82 });
  else if (format === "avif") img = img.avif({ quality: quality || 55 });
  else if (format === "gif") img = img.gif();
  else if (format === "tiff") img = img.tiff({ quality: quality || 90 });
  const info = await img.toFile(dest);
  return { output: dest, width: info.width, height: info.height, bytes: info.size, format };
}

async function traceToSvg(img, dest, colors) {
  const ImageTracer = require("imagetracerjs");
  const { data, info } = await img.resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
    .ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const svg = ImageTracer.imagedataToSVG(
    { width: info.width, height: info.height, data: new Uint8ClampedArray(data) },
    { numberofcolors: Math.max(2, Math.min(64, Number(colors) || 16)), ltres: 1, qtres: 1, pathomit: 8, roundcoords: 1, viewbox: true, strokewidth: 0 },
  );
  fs.writeFileSync(dest, svg);
  return { output: dest, width: info.width, height: info.height, bytes: Buffer.byteLength(svg), format: "svg", note: "traced vector (approximation of the raster image)" };
}
