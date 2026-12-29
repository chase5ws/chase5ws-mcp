import { test } from "node:test";
import assert from "node:assert/strict";
import { timestamp, today, clip, oneLine, slugify, frontmatter, fill } from "../src/lib/text.js";

test("timestamp formats local date and time", () => {
  assert.equal(timestamp(new Date(2026, 0, 2, 3, 4)), "2026-01-02 03:04");
  assert.match(timestamp(), /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);
  assert.match(today(), /^\d{4}-\d{2}-\d{2}$/);
});

test("clip truncates only when over max and tolerates nullish", () => {
  assert.equal(clip("abc", 5), "abc");
  assert.equal(clip("abcdef", 3), "abc …(truncated)");
  assert.equal(clip(null, 3), "");
  assert.equal(clip(undefined, 3), "");
});

test("oneLine collapses newlines", () => {
  assert.equal(oneLine("a \n  b\n\nc "), "a b c");
  assert.equal(oneLine(null), "");
});

test("slugify normalises, limits length and falls back", () => {
  assert.equal(slugify("Hello, World!"), "hello-world");
  assert.equal(slugify("--A  B--"), "a-b");
  assert.equal(slugify("abcdefghij", 4), "abcd");
  assert.match(slugify("中文"), /^topic-\d+$/);
  assert.match(slugify(null), /^topic-\d+$/);
});

test("frontmatter parses plain, quoted and block values", () => {
  assert.deepEqual(frontmatter("no front"), {});
  assert.deepEqual(frontmatter(null), {});
  const text = [
    "---",
    "name: demo",
    'quoted: "hello there"',
    "single: 'x y'",
    "folded: >",
    "  line one",
    "  line two",
    "literal: |",
    "  a",
    "  b",
    "empty:",
    "bad line",
    "---",
    "body",
  ].join("\n");
  assert.deepEqual(frontmatter(text), {
    name: "demo",
    quoted: "hello there",
    single: "x y",
    folded: "line one line two",
    literal: "a\nb",
    empty: "",
  });
  assert.deepEqual(frontmatter("---\r\na: 1\r\n---\r\n"), { a: "1" });
});

test("fill replaces every placeholder", () => {
  assert.equal(fill("{{a}}-{{b}}-{{a}}", { a: 1, b: "x" }), "1-x-1");
  assert.equal(fill("none", {}), "none");
});
