import { test } from "node:test";
import assert from "node:assert/strict";
import memTools from "../src/tools/start.js";
import skillTools from "../src/tools/skills.js";

const tool = (list, name) => list.find((t) => t.name === name);
const desc = (t) => (typeof t.description === "function" ? t.description() : t.description);

const BUDGET = {
  startHere: 16_000,
  startHereFull: 16_000,
  skillList: 8_000,
  skillListKeyword: 3_500,
  skillLoadCoding: 9_000,
  skillLoadDescription: 6_000,
};

test("start_here and skill_list stay under their size budgets", async () => {
  const sh = await tool(memTools, "start_here").run({});
  assert.ok(sh.length <= BUDGET.startHere, `start_here ${sh.length}`);
  const shFull = await tool(memTools, "start_here").run({ full: true });
  assert.ok(shFull.length <= BUDGET.startHereFull, `start_here full ${shFull.length}`);
  const list = await tool(skillTools, "skill_list").run({});
  assert.ok(list.length <= BUDGET.skillList, `skill_list ${list.length}`);
  const one = await tool(skillTools, "skill_list").run({ keyword: "agent" });
  assert.ok(one.length <= BUDGET.skillListKeyword, `skill_list keyword ${one.length}`);
  assert.ok(one.length < list.length * 0.5);
});

test("skill_load text and tool description stay under their size budgets", async () => {
  const coding = await tool(skillTools, "skill_load").run({ name: "coding" });
  assert.ok(coding.length <= BUDGET.skillLoadCoding, `skill_load coding ${coding.length}`);
  const d = desc(tool(skillTools, "skill_load"));
  assert.ok(d.length <= BUDGET.skillLoadDescription, `skill_load description ${d.length}`);
});
