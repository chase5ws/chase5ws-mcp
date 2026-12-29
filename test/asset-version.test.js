import "./isolate.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

process.env.EASY_MCP_OUTPUT_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "easy-out-"));
process.env.EASY_MCP_PROFILE_DATA = "off";
const { createWebServer, assetVersion, ASSET_FILES, ASSET_V_MARK } = await import("../src/web/server.js");

const AUTH = { authorization: "Basic " + Buffer.from("u:p").toString("base64") };
const PAGE = fs.readFileSync(new URL("../src/web/page.html", import.meta.url), "utf8");

async function withServer(fn) {
  const server = createWebServer({ user: "u", pass: "p" });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  try { await fn(`http://127.0.0.1:${server.address().port}`); } finally { server.close(); }
}

test("page.html: every icon URL uses the single ASSET_V placeholder, no hand-written ?v= dates", () => {
  assert.doesNotMatch(PAGE, /PIXEL_V|\?v=\d{6,}/);
  const refs = [...PAGE.matchAll(/["'`(]\/(?:favicon|apple-touch-icon|android-chrome|site\.webmanifest)[^"'`\s)]*/g)].map((m) => m[0].slice(1));
  assert.ok(refs.length >= 4, refs.join(" "));
  for (const r of refs) assert.match(r, /\?v=__ASSET_V__$/, r);
});

test("assetVersion is a content hash of the icons; it changes when a file changes", () => {
  assert.ok(ASSET_FILES.includes("favicon.svg"));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "assets-"));
  fs.writeFileSync(path.join(dir, "a.svg"), "<svg/>");
  const files = ["a.svg"];
  const v1 = assetVersion(dir, files);
  assert.match(v1, /^[0-9a-f]{12}$/);
  assert.equal(assetVersion(dir, files), v1);
  fs.writeFileSync(path.join(dir, "a.svg"), "<svg id=22/>");
  assert.notEqual(assetVersion(dir, files), v1);
  assert.match(assetVersion(), /^[0-9a-f]{12}$/);
});

test("server injects ASSET_V into the page; icons answer no-cache + ETag and 304 on a match", async () => {
  await withServer(async (base) => {
    const html = await (await fetch(base + "/", { headers: AUTH })).text();
    const v = assetVersion();
    assert.ok(!html.includes(ASSET_V_MARK));
    assert.ok(html.includes(`/favicon.svg?v=${v}`));
    for (const p of ["/favicon.svg", "/apple-touch-icon.png"]) {
      const r = await fetch(`${base}${p}?v=${v}`);
      assert.equal(r.status, 200, p);
      assert.match(r.headers.get("cache-control"), /no-cache/, p);
      const etag = r.headers.get("etag");
      assert.ok(etag, p);
      await r.arrayBuffer();
      const again = await fetch(`${base}${p}?v=${v}`, { headers: { "if-none-match": etag } });
      assert.equal(again.status, 304, p);
    }
  });
});
