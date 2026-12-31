# Good tests and honest mocks

Load when adding a mock, when set-up outgrows the test, or when reviewing or repairing tests.

## What a good test looks like

- **One behaviour.** If the name needs "and", split it. Several assertions about one result are fine.
- **The name is a sentence about the behaviour:** "rejects an empty email", not "test validate 2". The name alone should tell a reader what broke.
- **Arrange, act, assert,** with one action in the middle.
- **Readable alone.** Some repetition between tests is good. Values that matter for the result must be visible in the test, not hidden in a shared helper. Hide only what does not matter.
- **Independent.** Creates its own data, cleans up after itself, passes alone and in any order.
- **Repeatable.** No real clock, random seed, time zone, locale or network that you did not fix.
- **Checks the outcome,** not the route to it. "Newest first" checks the order of the returned list; it does not check that the query text contains `ORDER BY`.

## Tests that look fine and prove nothing

| Smell | Why it is useless | Repair |
|---|---|---|
| Expected value comes from the same function or helper | Both sides are wrong together | Write the literal by hand |
| `MAX_RETRIES` equals 5 | Fails only when someone decides to change it | "A call that keeps failing is tried 5 times, never a 6th" |
| Only checks that nothing was thrown, or that a result is defined | Almost any code passes | Check the actual result |
| Loop of assertions over a list that may be empty | Zero checks run | Check the length first |
| Async assertion that is not awaited | The test ends before the check | Await it; confirm by making it fail |
| Large snapshot | People accept every update without reading | Check the few fields that matter |
| Searches a source file, script or prompt for a line of text | Proves that the file is the file | Run it and check output, exit code, side effects |
| Checks that a removed thing is still gone | Guards nothing anyone would break | Delete it |
| Tests that the framework calls your handler | That is the framework's own test | Test what your handler returns |
| `expect(error)` without saying which | Passes on a typo inside the test | Check type and message or code |

Plain getters, constants and simple forwarding need no test of their own. They are covered by the first behaviour that uses them.

## Before you replace something with a mock

1. List everything the real one does, including side effects: writes a file, fills a cache, changes state.
2. Ask which of these the test relies on. Those must stay real, so mock the level **below** them.
3. Not sure? Run the test once against the real thing and watch what happens.

Example: `addTool()` detects duplicates by reading a config that `discoverTools()` writes. Mocking `discoverTools()` removes the write, so the duplicate test can never work. Mock only the slow server start inside it.

## Rules for doubles

- **Same shape as reality.** Copy a real response, with every field, and remove private data. A half-filled response hides the crash that comes when other code reads the missing field.
- **Can it still be true?** A stub goes stale when the real service changes. Keep at least one check of the real contract: an integration test, a recorded response with a date, or a schema.
- **Strict where the contract is strict.** If the amount or the order of calls matters, check it. A fake that accepts everything verifies nothing.
- **Separate answers per branch.** Success, refusal and broken reply each get their own, so that the wrong branch cannot satisfy the test.
- **Checking calls is right** when the call is the outcome: an email was sent once, a card was not charged twice.
- **Do not simulate what only the real thing can show.** A thrown error is not a killed process, and a mocked transaction is not a rollback.
- **Your wrapper, not their library.** Put a small adapter around a third-party client and replace the adapter.

If the mock set-up is longer than the test, or you cannot explain why a mock is there, write an integration test with real parts instead.

## Test helpers

Clean-up that only tests need belongs in test helpers. A `reset()` or `destroy()` in a production class that only tests call will one day be called in production.

Data builders should give valid defaults and let the test override what matters:

```js
export function anOrder(overrides = {}) {
  return { id: "o-1", total: 500, currency: "TWD", items: [{ sku: "A", qty: 1 }], ...overrides };
}
```

## Break it on purpose

Before finishing, make each of these mistakes in the changed code, one at a time, and restore the file after each:

- wrong boundary (`>` for `>=`) or a swapped condition
- wrong argument or constant
- the save, the event or the state change left out
- empty or default return
- the check for empty, missing or not-allowed input removed

A mistake that no test notices is a missing test. Do it by experiment for the riskiest one or two, and by thinking for the rest.

## Repairing an existing suite

Work in this order, since each step makes the next one believable: tests that never ran (skipped, filtered, not collected) → flaky tests (`root-cause`) → tests that cannot fail → missing behaviour in code that changes often or has had bugs → slow tests.

Report what you removed and why. Fewer honest tests are better than many that cannot fail, but the user should see the trade.
