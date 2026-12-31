# Simplify without changing behaviour

Load when asked to simplify, clean up or refactor working code.

Goal: the next reader understands it faster, and every caller gets exactly what it got before. Fewer lines is not the goal.

## Do not start when

- you do not understand yet why it is written this way: read callers, tests and history first. A strange line is often a repair for a real problem.
- it is slow-path tuning that was measured, and the simple version would be slower
- it will be replaced soon
- it is already clear. "Nothing worth changing" is a valid answer.

Stay inside the code the user named, or the recent change. List other places instead of touching them.

## Method

1. **Safety net.** Run the tests. If the part is not covered, pin its present behaviour first (`test-first`, old code). Without tests or a way to run it, propose the change and mark it as unverified.
2. **Write down what must stay:** results, errors and their types, side effects and their order, what is logged or sent, public names, speed where it matters.
3. **One change at a time.** Run the tests after each. If one fails, undo it; do not repair the test. Having to edit a test means that behaviour changed, or that the test was tied to internals. Say which.
4. **Compare at the end.** Is it really easier to read? If not, go back. Not every attempt succeeds.

Keep it apart from features and fixes. If you find a bug while tidying, report it and leave it: fixing it here would change behaviour in a change that promises not to. For a mechanical change across hundreds of lines use a tool (rename function of the editor, codemod) and check a sample by hand.

## What to look for, biggest gain first

| Signal | Move |
|---|---|
| Unused code, options nobody sets, a wrapper that only passes on | Remove. Search for uses by name, text, configuration and reflection first. Ask before deleting something public or anything you did not create |
| The same rule in several places | One function, if they must change together. Code that merely looks alike today stays separate |
| Own version of something the standard library or project has | Use the existing one, after comparing edge cases |
| Several flags that describe one state | One status value, so that impossible combinations disappear |
| Same condition repeated | Decide once, early, and pass on the result |
| Nesting three or more levels deep | Handle the exceptions first and return early |
| A function doing several things | Split where you can give each part a good name |
| Nested `? :`, clever one-liners, dense chains | Plain `if`, lookup table, named step in between |
| `run(true, false)` | Named options or two functions |
| Misleading or empty names (`data`, a `get…` that writes) | Say what it is or does |

Count what a reader has to keep in mind: branches, states, files to open. If this number does not fall, the complexity has only moved.

## Too much of it

- Removing a small helper whose name explained an idea.
- Joining two simple functions into one with a switch.
- A general solution for two cases.
- Removing the seam that lets tests replace a dependency.
- Renaming to your taste against the project's habit.
- Removing error handling because it looks untidy.

## "Equal" changes that are not equal

| Change | Difference |
|---|---|
| `a \|\| b` ↔ `a ?? b` | `0`, `""` and `false` |
| `return await f()` → `return f()` inside `try` | A rejection is no longer caught there |
| Removing `async` from a function | A direct throw no longer becomes a rejection |
| Loop with `await` → `Promise.all` | Order, load on the other side, the rest keeps running after a failure |
| `for` with early `return` → `forEach` | `return` no longer leaves the loop |
| Loop → list, or generator → list, in Python | Memory, and when side effects happen |
| `if x is None` → `if not x` | `0`, empty text and empty list |
| `sort` → `toSorted`, or copying an object | The caller may rely on the original being changed |
| Building an object from entries | Order of keys, and which duplicate wins |
| Joining two catches | A type of error is handled differently |
| Moving a check earlier | Which error comes first, and whether a side effect still happens |

## Report

```
Simplified src/orders/price.js. Behaviour unchanged.
- Three flags (isNew, isPaid, isClosed) -> one status: 8 combinations, of which 5 were impossible, are now 3.
- Nested discount conditions -> early returns, 4 levels -> 1.
- Removed local roundMoney; same as utils/money.js:8, compared for negative and .005 values.
Tests: 41 passed before and after, not edited.
Left alone: parseCoupon looks odd, but issue 212 explains why.
Found, not changed: a coupon that expired today is still accepted (price.js:63).
```

## Check

- [ ] Same tests, not edited, pass before and after
- [ ] Results, errors, side effects and public names are unchanged
- [ ] No unrelated files in the diff
- [ ] Fewer things to keep in mind, and you can say which
- [ ] Bugs found were reported, not quietly fixed
