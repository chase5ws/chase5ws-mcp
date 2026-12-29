import { test } from "node:test";
import assert from "node:assert/strict";
import { startHere } from "../src/onboarding.js";
import tools from "../src/tools/start.js";

const tool = tools.find((t) => t.name === "start_here");
const KEYWORDS = ["Always-on: how to work", "## Rules (always on", "\n1. ", "\n9. ", "/s/rules", "## Situation keywords", "One-time setup", "~/.claude/CLAUDE.md", "~/.codex/AGENTS.md", "~/.gemini/GEMINI.md", "skill_list"];

test("start_here default is compact and keeps every rule, setup and pointer keyword", () => {
  const compact = tool.run({});
  for (const k of KEYWORDS) assert.ok(compact.includes(k), `compact missing ${k}`);
});

test("start_here lists every skill, so the default and full answers match while no group is folded", () => {
  const full = tool.run({ full: true });
  assert.equal(full, startHere({ remote: false }));
  assert.equal(tool.run({}), full);
  assert.ok(full.length < 17000);
  for (const k of KEYWORDS) assert.ok(full.includes(k), `full missing ${k}`);
});

test("reverse: a result missing a required keyword is detected", () => {
  const broken = tool.run({}).replace("One-time setup", "");
  assert.ok(!KEYWORDS.every((k) => broken.includes(k)));
});
