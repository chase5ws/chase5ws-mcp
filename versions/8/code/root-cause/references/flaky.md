# Flaky tests and bugs that come and go

Load when the same code sometimes passes and sometimes fails, passes alone but fails with others, or fails only in CI.

"Flaky" is a symptom. Something differs between the runs: time, order, leftover state, load, data or environment. Find which. A flaky test is often the first sign of a real race that users will meet too, so do not assume that only the test is wrong.

## 1. Measure the failure rate

Run it many times without retries, and count.

```bash
fails=0
for i in $(seq 1 50); do
  npm test -- path/to/one.test.js >"/tmp/run-$i.log" 2>&1 || fails=$((fails + 1))
done
echo "$fails of 50 failed"
```

Keep the output of the failed runs, and compare one failed run with one good run. You need the rate to know later that the fix worked. After a fix, a bug that failed 1 time in 10 can still pass 10 runs in a row by luck (about 35%). To be about 95% sure, run **three times as many** as one failure used to take: 1 in 10 needs 30 clean runs, 1 in 100 needs 300.

## 2. Find what differs

| Test | If it changes the rate |
|---|---|
| Run it alone, then with its file, then with the whole suite | Another test leaves something behind |
| Random order, or reversed | Order dependence |
| One worker instead of several | Shared resource: port, file, database row, account |
| Under load, or with fewer processors | Timing |
| Add a delay **inside** the suspected window | A race; a delay that makes it fail every time is an excellent reproduction |
| Other time zone, end of month, midnight | Clock and date logic |
| Fixed random seed | Random data hits a real edge case; keep that seed as a test |
| Clean machine or container | Local leftovers, version difference, missing file |
| Memory and open connections over time | Leak; it fails late, not randomly |

## 3. Usual causes and their fixes

**Waiting for time instead of a condition.** Poll for the condition with a time limit and a message that says what was awaited:

```js
export async function waitFor(condition, description, timeoutMs = 5000, intervalMs = 20) {
  const deadline = Date.now() + timeoutMs;
  while (true) {
    const value = await condition();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out after ${timeoutMs} ms waiting for ${description}`);
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
}
```

Read the state freshly inside `condition`; a value stored before the loop never changes. A fixed delay is right only when time itself is the behaviour (debounce, an interval). Then first wait for the start event, and derive the number from the known interval, or use a fake clock.

**Lost update.** Two requests read the same value, both add one, one addition is lost. Let the database do it in one statement, use a transaction with the right lock, or a version check. A unique constraint stops duplicates; "look first, then insert" does not.

**Replies in the wrong order.** The slow answer to an old search overwrites the new one. Cancel the old request, or ignore every reply that is not for the latest.

**Not awaited.** Work continues after the test or request is finished, and its error lands in the next one. Search for calls without `await` and for listeners and timers that nobody stops.

**Order that was never promised.** Rows without `ORDER BY`, keys of a set, files in a folder. Sort, or compare without order.

**Shared state.** Global variables, caches, singletons, the same database row or temporary folder. Give each test its own, and restore what it changes even when it fails.

## 4. Find the test that leaves something behind

When a file or folder appears during the run, run test files one at a time and check after each. Start from a clean state, and set the two names first:

```bash
target="leftover-folder"
for f in $(git ls-files '*.test.js'); do
  npm test -- "$f" >/dev/null 2>&1
  if [ -e "$target" ]; then echo "left behind by $f"; break; fi
done
```

When test V fails only after others, split the list: run the first half and then V. If V fails, the culprit is in that half; otherwise try the other half. Repeat until one file is left. If neither half alone triggers it, two tests together are needed.

## 5. What not to do

- A longer sleep, a higher time limit or an automatic retry: the rate drops, the bug stays.
- Rerun until green and say it passed. Report it as flaky, with the rate.
- Delete or skip the test without the user's agreement. If it must be set aside, write down the reason, the rate and who will look at it.

## When it cannot be reproduced

Say so. Add a log at the suspected place with the values that would decide between your hypotheses, name the message or metric to watch for, and state what you will conclude from each outcome. This is a proper result; a guessed fix is not.

## Report

Rate before (7 of 50) → cause → how you made it fail every time → fix → rate after (0 of 100), with the same command and load.
