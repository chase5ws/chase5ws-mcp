import { test } from "node:test";
import assert from "node:assert/strict";
import { autoInstallIn, renderAutoInstall, setupBlock } from "../src/skills/registry.js";

test("auto-install switches parse, render and change the setup block", () => {
  const text = renderAutoInstall("", { cli: true, voice: false });
  assert.deepEqual(autoInstallIn(text), { cli: true, voice: false });
  assert.match(text, /^# 自動安裝開關/);
  assert.deepEqual(autoInstallIn(renderAutoInstall(text, { ...autoInstallIn(text), voice: true })), { cli: true, voice: true });
  const setup = { check: "x --version", install: "npm i -g x", note: "" };
  assert.match(setupBlock({ ...setup, auto: true }), /install it now/);
  assert.match(setupBlock({ ...setup, auto: false }), /do NOT install it yourself/);
});
