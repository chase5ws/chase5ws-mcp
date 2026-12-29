import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { tempProject } from "./helpers.js";

const { queueRepoFile, saveStatus, savesIdle } = await import("../src/lib/repo.js");

test("queued saves apply locally now and reach GitHub as merged commits", async () => {
  const root = tempProject();
  fs.writeFileSync(path.join(root, "f.txt"), "a");
  let remote = "a", puts = [];
  const realFetch = globalThis.fetch;
  process.env.GITHUB_TOKEN = "t";
  globalThis.fetch = async (url, init = {}) => {
    await new Promise((r) => setTimeout(r, 300));
    if ((init.method || "GET") === "GET") return new Response(JSON.stringify({ content: Buffer.from(remote).toString("base64"), sha: "s" }), { status: 200 });
    const body = JSON.parse(init.body);
    remote = Buffer.from(body.content, "base64").toString("utf8");
    puts.push(body.message);
    return new Response(JSON.stringify({ commit: { html_url: "c" } }), { status: 200 });
  };
  try {
    const opts = { repo: "me/x", root };
    const t0 = Date.now();
    assert.deepEqual(queueRepoFile("f.txt", (t) => t + "1", "one", opts), { github: "queued" });
    queueRepoFile("f.txt", (t) => t + "2", "two", opts);
    queueRepoFile("f.txt", (t) => t + "3", "three", opts);
    assert.equal(puts.length, 0, "answers without waiting for GitHub");
    assert.equal(fs.readFileSync(path.join(root, "f.txt"), "utf8"), "a123");
    assert.ok(saveStatus().pending >= 1);
    await savesIdle();
    assert.equal(remote, "a123");
    assert.equal(puts.length, 2);
    assert.match(puts[1], /two；three/);
    assert.equal(saveStatus().pending, 0);
    assert.equal(saveStatus().last.ok, true);
    assert.throws(() => queueRepoFile("f.txt", () => { throw new Error("bad input"); }, "x", opts), /bad input/);
  } finally {
    globalThis.fetch = realFetch;
    delete process.env.GITHUB_TOKEN;
  }
});
