import { test } from "node:test";
import assert from "node:assert/strict";
import { loadSkill, skillEntries } from "../src/skills/registry.js";
import { instructions } from "../src/instructions.js";
import { startHere } from "../src/onboarding.js";
import { publicIds } from "../src/boost.js";

const PRIVATE = /老周|段譽|石破天|一燈大師|黃蓉|掃地僧|小曾|Jarvis|crewdeck|memory_context|role_load|lesson_add|start-tool|Mac mini/i;

test("the connector works for any AI: no team, memory or personal text in what it sends", () => {
  for (const text of [instructions(), instructions({ remote: true, cloud: true }), startHere({ remote: true }), ...skillEntries().map((s) => loadSkill({ name: s.id }))]) assert.doesNotMatch(text, PRIVATE);
  assert.deepEqual(skillEntries().map((s) => s.id).sort(), publicIds().sort(), "every skill here is shared");
  assert.throws(() => loadSkill({ name: "lazy-agy" }), /not found here/);
});

test("the owner's AI gets the same method first, inside the 2 KB some apps keep", () => {
  const text = instructions({ remote: true, cloud: true });
  assert.match(text, /^# Always-on: how to work/);
  assert.ok(Buffer.byteLength(text.slice(0, text.indexOf("Custom rules"))) <= 2048);
});
