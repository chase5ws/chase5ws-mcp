import { test } from "node:test";
import assert from "node:assert/strict";
import { authorRules } from "../src/instructions.js";

test("RULES.md has nine rules and leaves members, quotas and dispatch to CrewDeck", () => {
  const rules = authorRules();
  assert.equal(rules.length, 9);
  assert.match(rules[8], /^Honesty rule/);
  assert.doesNotMatch(rules.join("\n"), /段譽|石破天|一燈大師|黃蓉|掃地僧|01:00|claude-wake/);
});
