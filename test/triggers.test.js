import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { publicSkills, routes } from "../src/boost.js";
import { withVersion } from "../src/versions.js";

const cases = JSON.parse(fs.readFileSync(new URL("../bench/triggers.json", import.meta.url), "utf8"));
const TRIAL = 8;
const skills = withVersion(TRIAL, publicSkills);

test("every shared skill has at least three trigger messages, and every message names a shared skill", () => {
  const names = skills.map((s) => s.name);
  for (const name of names) assert.ok(cases.filter((c) => c.skill === name).length >= 3, name);
  assert.deepEqual(cases.filter((c) => !names.includes(c.skill)), []);
  assert.equal(new Set(cases.map((c) => c.prompt)).size, cases.length);
});

test("every shared skill has a route and a when-to-use line", () => {
  const routed = new Set(withVersion(TRIAL, routes).flatMap((r) => r.names));
  for (const s of skills) { assert.ok(routed.has(s.name), `${s.name} has no route`); assert.ok(s.when, `${s.name} has no when`); }
});

test("skill bodies are English; Chinese stays in the trigger words and in the zh-terms files", () => {
  const share = (text) => (text.match(/\p{Script=Han}/gu) || []).length / text.length;
  for (const s of skills) {
    const body = fs.readFileSync(`${s.folder}/SKILL.md`, "utf8").replace(/^---[\s\S]*?\n---\n/, "");
    assert.ok(share(body) < 0.02, `${s.name}: ${(share(body) * 100).toFixed(1)}% Chinese`);
  }
});
