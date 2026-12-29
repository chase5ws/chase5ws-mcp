import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

process.env.EASY_MCP_HOME = fs.mkdtempSync(path.join(os.tmpdir(), "easy-split-"));
const server = await import("../src/web/server.js");
const util = await import("../src/web/http-util.js");
const assets = await import("../src/web/assets.js");
const skills = await import("../src/web/public-skills.js");
const device = await import("../src/web/device-auth.js");
const signinRoutes = await import("../src/web/signin-routes.js");

test("server.js still exports its public names, backed by the split modules", () => {
  for (const n of ["health", "createWebServer", "startWeb", "webCredentials", "isAuthPath", "checkAuth", "installLine", "deviceAuth", "assetVersion", "ASSET_FILES", "ASSET_V_MARK"]) {
    assert.ok(n in server, n);
  }
  assert.equal(server.checkAuth, util.checkAuth);
  assert.equal(server.installLine, skills.installLine);
  assert.equal(server.deviceAuth, device.deviceAuth);
  assert.equal(server.assetVersion, assets.assetVersion);
  assert.equal(server.ASSET_FILES, assets.ASSET_FILES);
});

test("split modules expose what server.js needs", () => {
  for (const n of ["send", "sendCached", "readBody", "readRaw", "readForm", "baseUrl", "safeEqual", "CORS", "MAX_BODY"]) assert.ok(n in util, n);
  for (const n of ["PAGE", "ICONS", "ICON_TYPES", "BRAND_DIR", "brandManifest", "pageData", "iconData"]) assert.ok(n in assets, n);
  for (const n of ["listSkills", "publicSkills", "skillText", "installLine"]) assert.equal(typeof skills[n], "function", n);
  for (const n of ["denyDevice", "isOwnerRequest", "sessionKey", "deviceAuth"]) assert.equal(typeof device[n], "function", n);
  for (const n of ["handleOAuth", "handleSignin", "discordLogin"]) assert.equal(typeof signinRoutes[n], "function", n);
  assert.ok(signinRoutes.HTML && signinRoutes.PAGE_CSP);
});

test("http-util helpers behave as before", () => {
  assert.equal(util.checkAuth(undefined, undefined, undefined), true);
  assert.equal(util.checkAuth("Basic " + Buffer.from("a:b").toString("base64"), "a", "b"), true);
  assert.equal(util.checkAuth("Basic " + Buffer.from("a:x").toString("base64"), "a", "b"), false);
  assert.equal(util.safeEqual("x", "x"), true);
  assert.equal(util.safeEqual("x", "y"), false);
  assert.equal(util.baseUrl({ headers: { host: "h.test", "x-forwarded-proto": "https" } }), "https://h.test");
  assert.equal(skills.installLine({ check: "c", install: "i" }), "c >/dev/null 2>&1 || { i; }");
  assert.equal(skills.installLine({}), null);
});

test("a built server answers through every split module", async () => {
  const web = server.createWebServer({ user: "me", pass: "secret" });
  await new Promise((r) => web.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${web.address().port}`;
  const auth = { authorization: "Basic " + Buffer.from("me:secret").toString("base64") };
  try {
    assert.equal((await fetch(base + "/health")).status, 200);
    assert.equal((await fetch(base + "/api/skills")).status, 401);
    assert.equal((await fetch(base + "/api/skills", { headers: auth })).status, 200);
    assert.equal((await fetch(base + "/api/desk", { headers: auth })).status, 404);
    assert.equal((await fetch(base + "/favicon.png")).status, 200);
    assert.equal((await fetch(base + "/s")).status, 200);
    assert.equal((await fetch(base + "/oauth/authorize")).status, 400);
  } finally { web.close(); }
});
