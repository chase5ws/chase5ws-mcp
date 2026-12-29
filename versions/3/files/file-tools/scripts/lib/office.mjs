import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { OFFICE_TYPES } from "./guard.mjs";
import { outputPath, resolveInput } from "./common.mjs";

export { OFFICE_TYPES };
const CANDIDATES = [process.env.SOFFICE_BIN, "soffice", "libreoffice", "/Applications/LibreOffice.app/Contents/MacOS/soffice"].filter(Boolean);

function exec(cmd, args, timeoutMs) {
  return new Promise((resolve) => {
    let out = "";
    let child;
    try { child = spawn(cmd, args, { stdio: ["ignore", "pipe", "pipe"] }); } catch (e) { return resolve({ code: -1, out: e.message, missing: true }); }
    const timer = setTimeout(() => child.kill("SIGKILL"), timeoutMs);
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (out += d));
    child.on("error", (e) => { clearTimeout(timer); resolve({ code: -1, out: e.message, missing: e.code === "ENOENT" }); });
    child.on("close", (code) => { clearTimeout(timer); resolve({ code, out }); });
  });
}

export async function officeToPdf({ input, output, timeoutMs = 180_000 }) {
  const src = resolveInput(input);
  const ext = path.extname(src).slice(1).toLowerCase();
  if (!OFFICE_TYPES.includes(ext)) throw new Error(`Unsupported type .${ext}. Supported: ${OFFICE_TYPES.join(", ")}`);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "easy-office-"));
  const profile = pathToFileURL(path.join(tmp, "profile")).href;
  try {
    for (const bin of CANDIDATES) {
      const r = await exec(bin, [`-env:UserInstallation=${profile}`, "--headless", "--norestore", "--convert-to", "pdf", "--outdir", tmp, src], timeoutMs);
      if (r.missing) continue;
      const made = path.join(tmp, path.parse(src).name + ".pdf");
      if (!fs.existsSync(made)) throw new Error(`LibreOffice could not convert the file.\n${r.out.slice(-800)}`);
      const dest = outputPath(output, { kind: "pdf", base: src, ext: "pdf" });
      fs.copyFileSync(made, dest);
      return { output: dest, bytes: fs.statSync(dest).size };
    }
    throw new Error("LibreOffice is not installed (soffice not found). Install it, or set SOFFICE_BIN.");
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}
