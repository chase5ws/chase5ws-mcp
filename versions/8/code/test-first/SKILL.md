---
name: test-first
description: >-
  Write the failing test before the code, watch it fail for the right reason,
  then write the least code that passes and tidy up. Also decides what to test,
  what to mock, unit versus integration versus end-to-end, and how to add tests
  to old code that has none. Use when the user says add a feature, change
  behaviour, write tests, TDD, unit test, coverage, or when a bug's cause is
  already known and needs a regression test. Not for finding an unknown cause
  (`root-cause`), clicking through a page by hand (`browser-qa`) or the final
  proof that work is finished (`verify-done`) (先寫測試、寫測試、單元測試、整合測試、
  端對端測試、測試覆蓋率、舊程式補測試、TDD).
---

# test-first

Goal: every behaviour you add or change has a test that was seen failing without the code and passing with it. A test that never failed might be testing nothing, so the failure is the evidence and not a formality.

## Scale it

| Task | Do |
|---|---|
| Text, styling, config value, generated code, throwaway experiment | No test first. Check the result directly and say that you did. |
| One small behaviour or a fix with a known cause | One failing test, the fix, the related tests, then the whole suite once. |
| A feature | List the behaviours first (step 1), then one cycle per behaviour. |
| Change in old code without tests | Pin today's behaviour first: load `references/legacy-code.md`. |
| Cause of a bug unknown | `root-cause` first; come back here for the regression test. |

A prototype that is going to be kept stops being throwaway: write its tests before building on it.

## 0. Learn how this project tests

Do this once, before the first test. Guessing `npm test` in a project that uses something else gives a "pass" that ran nothing.

- Read the project instructions, the build file and the CI file. Find the command for **one** test and the command for the **whole** suite. Prefer the wrapper in the repo (`./gradlew`, `make test`, a script) to a global tool.
- The package manager and the test runner are different things: `bun test` runs Bun's own runner, `bun run test` runs the project's script.
- Open two neighbouring tests and copy their location, naming and helpers.
- Run the suite before changing anything. Write down what already fails, so that old failures are not mistaken for yours, or the reverse.

No test setup at all? Use the runner built into the language (`node --test`, `python -m unittest`, `go test`, `cargo test`). Ask before adding a test framework as a dependency.

## 1. List the behaviours

One line each: situation → result that a caller or user can see. Cover, where they exist:

- the normal case
- each boundary, on both sides (limit is 1000: test 999 and 1000)
- empty, missing, malformed and repeated input
- not allowed (wrong user, no login)
- the dependency fails or is slow
- two at once, or the same request twice, when state is shared

If the request does not say what should happen in one of these, name the gap and state the choice you made. The test will otherwise turn your guess into a rule without anyone noticing.

Order: the simplest case that forces real code first, then the riskiest.

## 2. Red: write one test and see it fail

1. Before the body, finish this sentence: "This test fails if someone breaks ___." If you cannot, or the answer is "changes the wording" or "changes a constant", pick another behaviour to test.
2. Write the call the way you wish it looked, then the expected result as a **literal you worked out yourself**. An expected value computed with the code under test always agrees with it.
3. Run only this test and read the message.

| What you see | Meaning | Next |
|---|---|---|
| Assertion fails: wanted X, got the old result | Right failure | Step 3 |
| Function, route or field does not exist yet | Right failure only for something new | Add an empty version, run again, get an assertion failure |
| Syntax, import, setup or connection error | The test is broken | Repair the test, run again |
| It passes | Behaviour already exists, or the test checks nothing | Break the code to find out which; keep, repair or drop the test |
| "0 tests", or skipped | Nothing ran | Fix the name, path or filter |

Do not touch the production code before you have the right failure.

## 3. Green: the least code that passes

- Write only what this test needs. No extra options, no clean-up of neighbouring code.
- Still failing? Change the code, not the test. Change the test only if it states the wrong requirement, and say so.
- Never special-case the test's input. If the shortest passing code is a hard-coded answer, the next test should be the second example that makes it impossible.
- Run the test, then the tests around it. New warnings in the output count as something to fix.

## 4. Refactor: tidy while green

Remove duplication, improve names, extract a helper. No new behaviour, and run the tests after each step. If a test breaks during a pure tidy-up, either the behaviour changed (undo) or the test was tied to internals (rewrite the test against the result). Nothing to tidy is a normal outcome.

Then take the next behaviour. Do not write all the tests first and all the code after: the later tests will be guesses about a design that does not exist yet.

## Code was written before the test

It happens; the missing piece is the failure, so get it now:

1. Write the test from the requirement, not by reading the code.
2. Remove or break the new code in the smallest way (keep a copy of the file first), run, see the test fail.
3. Put the code back, run, see it pass.

If your own untested code is small, deleting it and starting from the test is often faster and gives a cleaner interface. Never throw away code the user wrote or asked you to keep.

## Choosing the level

Use the lowest level at which the bug could really happen.

| The risk is in | Test | Typical speed |
|---|---|---|
| Rules, calculations, parsing, state changes | Unit: no network, disk or database | milliseconds |
| SQL, an HTTP route, files, a queue, how two modules fit | Integration: the real thing, local or in a container | up to seconds |
| A flow that must never break (sign in, pay, save) | End-to-end: a few, through the real interface | seconds to minutes |

- Most tests should be small, but this is a result and not a quota. A thin app that is mainly database calls rightly has more integration tests.
- A mocked database cannot find a wrong column, a missing `SELECT` field or a failed rollback. Test those against a real engine of the same kind as production.
- When a lower-level test already covers a rule, the end-to-end test only proves that the parts are connected.
- When one function has two paths for the same answer (demo and real, cached and fresh, old and new version), run the same expectations against both. Changing one path and forgetting the other is a common mistake in AI-written code.

Before writing browser or end-to-end tests load `references/end-to-end.md`.

## Mocks

Prefer in this order: the real thing → a small working fake (in-memory store) → a stub with a fixed answer → a mock that checks calls.

Replace a dependency only when it is slow, random, costs money or reaches the outside world: clock, random numbers, payment, email, third-party API. Replace it at the edge you own and keep everything inside real. Never assert that the mock itself exists or returned what you told it to.

Load `references/good-tests.md` when you add a mock, when set-up is longer than the test, or when you are asked to review or repair existing tests.

## When it is hard to test

| Problem | Usual cause and answer |
|---|---|
| Needs ten mocks | The code mixes decisions with input/output. Move the decision into a function that takes values and returns a value. |
| Needs the current time or a random number | Pass the clock or generator in. |
| Only reachable through a private method | Test through the public call; if that is impossible the private part wants to be its own unit. |
| Do not know what to assert | The requirement is unclear. Ask, or state the assumption. |

## Coverage

Use a coverage report to find lines nobody tested, then decide whether they matter. Do not chase a percentage unless the project sets one; tests written for the number usually check nothing. Better question: change `<` to `<=`, drop a condition, return early, skip the save. Does a test fail for each? If not, a behaviour is unprotected.

## Worked example

Request: "Orders of 1000 or more ship free, otherwise shipping is 80." Test in `shipping.test.js`, run with `node --test`:

```js
import { test } from "node:test";
import assert from "node:assert/strict";
import { shippingFee } from "./shipping.js";

test("order of exactly 1000 ships free", () => {
  assert.equal(shippingFee(1000), 0);
});

test("order of 999 pays 80", () => {
  assert.equal(shippingFee(999), 80);
});
```

Both are shown together for space; they were written one at a time. The first run used an empty function: `actual: undefined, expected: 0`, the right failure. `return 0` made it pass, so the second test (999) then failed with `actual: 0, expected: 80` and forced the real rule. The code in `shipping.js`:

```js
export function shippingFee(total) {
  return total >= 1000 ? 0 : 80;
}
```

Report:

```
Behaviour             Test                               Before           After
1000 or more is free  order of exactly 1000 ships free   got undefined    pass
under 1000 pays 80    order of 999 pays 80               got 0            pass
Whole suite: node --test, 42 passed, 0 failed, 0 skipped
Not stated: a negative total. I left it as is and did not test it.
```

## Before saying done

- [ ] Each new or changed behaviour has a test, and each was seen failing for the expected reason
- [ ] Expected values are literals, not computed by the code under test
- [ ] Boundaries and at least one failure case are covered, or listed as not covered
- [ ] The whole suite ran after the last edit; the report gives the command and the numbers passed, failed and skipped
- [ ] Failures that existed before are listed by name, not hidden
- [ ] No test was deleted, skipped or weakened to get green
- [ ] No method exists in production code only for a test

Then go through `verify-done`: passing tests show that the parts work, not that the user's flow does.
