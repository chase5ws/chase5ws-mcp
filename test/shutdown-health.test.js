import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { createHealth, installShutdown } from "../src/lib/shutdown.js";

const ROOT = path.resolve(import.meta.dirname, "..");
const listen = (s) => new Promise((r) => s.listen(0, "127.0.0.1", () => r(s.address().port)));

test("health: 一直回 200，不再等資料庫", () => {
  const h = createHealth();
  assert.deepEqual(h.check(), { status: 200, body: { ok: true } });
});

test("health: 排空中回 503", () => {
  const h = createHealth();
  h.drain();
  const r = h.check();
  assert.equal(r.status, 503);
  assert.equal(r.body.draining, true);
});

test("shutdown: 等進行中的請求做完才關，且不再收新連線", async () => {
  let release, onArrived;
  const gate = new Promise((r) => { release = r; });
  const arrived = new Promise((r) => { onArrived = r; });
  const server = http.createServer(async (req, res) => { onArrived(); await gate; res.end("done"); });
  const port = await listen(server);
  const events = [];
  let exited = null;
  const stop = installShutdown(server, { timeoutMs: 10_000, signals: [], log: () => {}, onDrain: () => events.push("drain"), onClose: () => events.push("close"), exit: (c) => { exited = c; } });
  const inflight = fetch(`http://127.0.0.1:${port}/`).then((r) => r.text());
  await arrived;
  const finished = stop("SIGTERM");
  await new Promise((r) => setTimeout(r, 150));
  assert.equal(exited, null);
  await assert.rejects(fetch(`http://127.0.0.1:${port}/`, { signal: AbortSignal.timeout(2000) }));
  release();
  assert.equal(await inflight, "done");
  await finished;
  assert.equal(exited, 0);
  assert.deepEqual(events, ["drain", "close"]);
});

test("shutdown: 請求卡住時到上限就強制收尾", async () => {
  const server = http.createServer(() => {});
  const port = await listen(server);
  let exited = null;
  const stop = installShutdown(server, { timeoutMs: 300, signals: [], log: () => {}, exit: (c) => { exited = c; } });
  fetch(`http://127.0.0.1:${port}/`).catch(() => {});
  await new Promise((r) => setTimeout(r, 100));
  const t0 = Date.now();
  await stop("SIGTERM");
  assert.equal(exited, 0);
  assert.ok(Date.now() - t0 < 2000);
});

test("shutdown: 重複訊號只收尾一次", async () => {
  const server = http.createServer((req, res) => res.end("x"));
  await listen(server);
  let count = 0;
  const stop = installShutdown(server, { timeoutMs: 500, signals: [], log: () => {}, onClose: () => { count++; }, exit: () => {} });
  await Promise.all([stop("SIGTERM"), stop("SIGTERM")]);
  assert.equal(count, 1);
});

test("shutdown: 真的對 web 程序送 SIGTERM 會乾淨結束（exit 0）", async () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "sd-home-"));
  const { spawn } = await import("node:child_process");
  const port = 20000 + Math.floor(Math.random() * 20000);
  const child = spawn(process.execPath, [path.join(ROOT, "src/web/server.js")], {
    env: { ...process.env, PORT: String(port), HOST: "127.0.0.1", EASY_MCP_HOME: home, EASY_MCP_PROFILE_DATA: "off", EASY_MCP_MEMORY_FILES_ONLY: "1", NODE_ENV: "test", RAILWAY_ENVIRONMENT: "", WEB_USER: "", WEB_PASSWORD: "" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let up = false;
  for (let i = 0; i < 100 && !up; i++) {
    try { up = (await fetch(`http://127.0.0.1:${port}/health`)).status === 200; } catch { await new Promise((r) => setTimeout(r, 100)); }
  }
  assert.ok(up, "web 沒起來");
  const exit = new Promise((r) => child.on("exit", (code, sig) => r({ code, sig })));
  child.kill("SIGTERM");
  const r = await Promise.race([exit, new Promise((x) => setTimeout(() => x({ timeout: true }), 10_000))]);
  if (r.timeout) child.kill("SIGKILL");
  assert.deepEqual(r, { code: 0, sig: null });
});

test("entrypoint: 擁有者已經對就不跑 chown -R，不對才跑", () => {
  const bin = fs.mkdtempSync(path.join(os.tmpdir(), "ep-bin-"));
  const data = fs.mkdtempSync(path.join(os.tmpdir(), "ep-data-"));
  const log = path.join(bin, "calls.log");
  const shim = (name, body) => { fs.writeFileSync(path.join(bin, name), `#!/bin/sh\n${body}\n`, { mode: 0o755 }); };
  shim("id", `[ "$1" = "-u" ] && echo 0 && exit 0; /usr/bin/id "$@"`);
  shim("chown", `echo chown "$@" >> "${log}"`);
  shim("setpriv", `echo setpriv >> "${log}"`);
  const me = os.userInfo().username;
  const run = (appUser) => {
    fs.rmSync(log, { force: true });
    const r = spawnSync("/bin/sh", [path.join(ROOT, "docker-entrypoint.sh"), "true"], { env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, DATA_DIR: data, APP_USER: appUser }, encoding: "utf8" });
    assert.equal(r.status, 0, r.stderr);
    return fs.existsSync(log) ? fs.readFileSync(log, "utf8") : "";
  };
  const same = run(me);
  assert.doesNotMatch(same, /chown/);
  assert.match(same, /setpriv/);
  const other = run("nobody");
  assert.match(other, /chown -R nobody:nobody/);
});

const httpGet = (port, pathName, agent) => new Promise((resolve, reject) => {
  const req = http.request({ host: "127.0.0.1", port, path: pathName, method: "GET", agent }, (res) => {
    const socket = res.socket;
    res.resume();
    res.on("end", () => resolve({ status: res.statusCode, socket }));
  });
  req.on("error", reject);
  req.end();
});

test("keep-alive: 同一條連線閒置 6 秒後再送一次請求仍成功", async () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "ka-home-"));
  const prevHome = process.env.EASY_MCP_HOME;
  const prevProfile = process.env.EASY_MCP_PROFILE_DATA;
  const prevFiles = process.env.EASY_MCP_MEMORY_FILES_ONLY;
  process.env.EASY_MCP_HOME = home;
  process.env.EASY_MCP_PROFILE_DATA = "off";
  process.env.EASY_MCP_MEMORY_FILES_ONLY = "1";
  const { createWebServer } = await import("../src/web/server.js");
  const server = createWebServer();
  const agent = new http.Agent({ keepAlive: true, maxSockets: 1 });
  try {
    const port = await listen(server);
    const r1 = await httpGet(port, "/health", agent);
    assert.equal(r1.status, 200);
    let closed = false;
    r1.socket.once("close", () => { closed = true; });
    await new Promise((r) => setTimeout(r, 6000));
    const r2 = await httpGet(port, "/health", agent);
    assert.equal(r2.status, 200);
    assert.equal(closed, false);
    assert.equal(r2.socket, r1.socket);
    assert.ok(server.keepAliveTimeout > 90_000, `keepAliveTimeout=${server.keepAliveTimeout}`);
    assert.ok(server.headersTimeout > server.keepAliveTimeout, `headersTimeout=${server.headersTimeout}`);
  } finally {
    agent.destroy();
    server.close();
    if (prevHome === undefined) delete process.env.EASY_MCP_HOME; else process.env.EASY_MCP_HOME = prevHome;
    if (prevProfile === undefined) delete process.env.EASY_MCP_PROFILE_DATA; else process.env.EASY_MCP_PROFILE_DATA = prevProfile;
    if (prevFiles === undefined) delete process.env.EASY_MCP_MEMORY_FILES_ONLY; else process.env.EASY_MCP_MEMORY_FILES_ONLY = prevFiles;
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test("shutdown: 有閒置 keep-alive 連線時關機仍在 2 秒內完成", async () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "ka-sd-home-"));
  const prevHome = process.env.EASY_MCP_HOME;
  const prevProfile = process.env.EASY_MCP_PROFILE_DATA;
  const prevFiles = process.env.EASY_MCP_MEMORY_FILES_ONLY;
  process.env.EASY_MCP_HOME = home;
  process.env.EASY_MCP_PROFILE_DATA = "off";
  process.env.EASY_MCP_MEMORY_FILES_ONLY = "1";
  const { createWebServer } = await import("../src/web/server.js");
  const server = createWebServer();
  const agent = new http.Agent({ keepAlive: true, maxSockets: 1 });
  try {
    const port = await listen(server);
    let exited = null;
    const stop = installShutdown(server, { timeoutMs: 8000, signals: [], log: () => {}, exit: (c) => { exited = c; } });
    const r1 = await httpGet(port, "/health", agent);
    assert.equal(r1.status, 200);
    const t0 = Date.now();
    await stop("SIGTERM");
    assert.equal(exited, 0);
    assert.ok(Date.now() - t0 < 2000, `shutdown took ${Date.now() - t0}ms`);
  } finally {
    agent.destroy();
    server.close();
    if (prevHome === undefined) delete process.env.EASY_MCP_HOME; else process.env.EASY_MCP_HOME = prevHome;
    if (prevProfile === undefined) delete process.env.EASY_MCP_PROFILE_DATA; else process.env.EASY_MCP_PROFILE_DATA = prevProfile;
    if (prevFiles === undefined) delete process.env.EASY_MCP_MEMORY_FILES_ONLY; else process.env.EASY_MCP_MEMORY_FILES_ONLY = prevFiles;
    fs.rmSync(home, { recursive: true, force: true });
  }
});
