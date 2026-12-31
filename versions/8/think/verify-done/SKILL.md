---
name: verify-done
description: >-
  Prove that work is finished before saying so: match every requirement to a real run, walk the true user flow, try
  wrong and boundary cases, show that a test can fail, report done / not done / not checked honestly, then let the
  user choose how to finish the branch. Use before saying done, fixed or passing, before a commit, pull request or
  release, or when the user asks "is it finished?", "did you test it?". Not for reading a diff for defects
  (`code-review`), writing tests during the build (`test-first`) or finding a cause (`root-cause`).
  （驗收、完成了嗎、測過了嗎、確認、驗證、上線前檢查、合併、收尾、證據）
---

# verify-done

Goal: every "it works" that you say has a run behind it that you made on this version and read yourself. The user can then trust your report without repeating the work.

"Should work" is a guess. A passing test suite shows that the tests pass; it does not show that the request is fulfilled.

## Scale it

| Change | Proof |
|---|---|
| Text, colour, small config | Look at the result where it appears. One line in the reply. |
| Bug fix | Reproduce the original problem, show that it is gone, run nearby tests, show that the new test can fail. |
| Feature | All steps below. |
| Touches login, money, stored data, or goes to real users | All steps, a second opinion (step 6), and `references/launch.md` before release. |
| Not code (document, slides, data) | Same idea: list what was asked, open the final file as its reader would, check each point. Files: `docx-check`, `deck-check`. |

Match the effort to the damage a mistake would do. Do not run the same command again on unchanged code; it adds nothing.

## The rule for one claim

1. Which run would prove this sentence?
2. Run it, complete and now, on the current version.
3. Read the output: exit code, number of tests run, failures, skipped, warnings.
4. Say what it shows, with the evidence. If it shows less, say less.

| Claim | Proof | Not proof |
|---|---|---|
| Tests pass | this run: 0 failures, and the expected number ran | an earlier run; "0 tests found"; a cached result |
| It builds | the build command ended with exit code 0 | the linter is happy |
| The bug is fixed | the original steps now give the right result | the code was changed |
| The test protects us | it failed without the change | it passes |
| The requirement is met | its acceptance criterion was run | the test suite is green |
| Another agent finished it | you saw the change and ran the proof | its report says so |
| It is live | the live address answers with the new version | the deploy command returned |

## 1. Make the list first

Take the original request, the spec and every later message. Write one row per requirement, criterion and promise, **before** looking at what was built; otherwise you will list what exists instead of what was asked. No written spec? Take the user's sentences one by one.

| ID | What must be true | How I check | Result | Evidence |
|---|---|---|---|---|

Also look for the opposite: things that were built but not asked for. Name them.

## 2. Run the project's checks

Use the commands the project defines, in this order: build, types, lint, tests. If the build fails, the later results mean nothing.

- Before running tests, make sure they point to a local or test database and service. If they point to a live one, stop and tell the user.
- Compare failures with the state before your change. "It was already broken" is a claim too: show it on the old version.
- Do not count skipped tests as passed. Report the number.
- Do not install or replace tools only to get a pass. A check that cannot run is "not checked".

## 3. Walk the real flow

Start the real thing and use it the way its user will: click the page, call the endpoint, run the command, open the file. Start from the user's starting point, not from a prepared inner state. Look at the result where the user sees it, then check the lasting effect: is it still there after a reload, is the record right, did the mail arrive in the test inbox?

- Web page: `browser-qa`. Check the console and failed requests too, not only the picture.
- Library: use it from a small separate program, installed the way a user would install it.
- Script or job: run it on a copy of realistic data, then run it a second time. Does the second run do damage?
- Replaced parts (fake payment, fake mail) prove only your side. Say which parts were not real.

## 4. Try to break it

Choose the cases that fit the change; aim for the ones that would hurt.

| Kind | Try |
|---|---|
| Boundary | exactly at the limit, one below, one above, zero, empty, very long |
| Wrong input | missing, wrong type, wrong order, strange characters |
| Not allowed | signed out; signed in as somebody else, by direct request and not only in the page |
| Repeat | double click, reload, retry after a timeout |
| Same moment | two sessions change the same thing |
| Failure halfway | service down, connection cut; is anything left half done? |
| Old data | records from before the change |
| Neighbours | the two or three features that use the same code |

For each: what happened, and was it what a sensible user would expect?

## 5. Prove that the test can fail

A test that has never failed may be testing nothing. For each important new test:

1. It passes with the change.
2. Take the change away, or break the rule it protects (turn `>=` into `>`).
3. It must fail, **for the reason you expect** and not because of a typing error.
4. Put the change back exactly. Run again: it passes.

Keep a copy of the file before step 2 and restore from that copy. Do not restore with a version-control command that resets the file: it also deletes your other unsaved changes. At the end, compare with the copy to be sure that nothing broken stayed behind.

If you saw the test fail before you wrote the code, steps 2-3 are already done.

Also look at how the pass was reached. A test that was skipped, deleted or weakened, a new "ignore this warning" mark, a lowered limit, an empty error handler or a fixed answer for the test's input is a finding, not a pass.

## 6. Get a second opinion on risky points

For a decision that is hard to undo, or a claim that tools cannot check ("safe when two people do it at once"), ask someone who did not build it. If you can start a separate agent, give it the change and the requirements, **not** your conclusion:

```text
Find what is wrong with this. Assume the author is too confident.
Look for unstated assumptions, missed cases, shared state, and ways the requirements could be broken.
Do not praise or summarise. If you find nothing after a careful look, say so.
CHANGE: ...
REQUIREMENTS: ...
```

Include known evidence against your view. Then judge each finding yourself: real, a known trade-off that the user should hear about, or wrong because context was missing. Stop when only small points come back, or after three rounds; more rounds mean that the work is not ready. Without a second agent, do it as a separate pass and call it a self-review.

## 7. When something fails

Do not repair in a hurry and tick the row. Find the cause (`root-cause`), repair it, then rerun that row **and** everything the repair could touch. Old evidence for the changed part no longer counts. If the same row fails three times, stop and tell the user what you know.

## 8. Report

Answer first, then evidence. Three groups, never mixed:

- **Done and checked**, with the proof.
- **Not done**, with the reason.
- **Not checked**, with the reason and how the user can check it.

```markdown
Members can cancel their own bookings. One point is open: I could not test the email.

Checked
| | What | Evidence |
|---|---|---|
| AC-01 | Cancel at exactly 2 h | test, and clicked through as a member: shows "Cancelled" |
| AC-02 | 1 h 59 min is refused | test; it failed when I changed >= to > |
| AC-03 | Another member's booking | direct request with a second account: 404, booking unchanged |
| AC-04 | Slot is free at once | second browser session could book it |
All tests: 148 passed, 0 failed, 2 skipped (both skipped before this change). Build: exit 0.

Not done: nothing from the spec.
Not checked: the cancel email in a real inbox. The test setup has no mail server. To check: cancel one booking on staging.

Decided for you: a second click on Cancel does nothing and shows no error.
Noticed, not touched: the nightly job still frees slots; it is no longer needed.
```

Rules for the report:

- One failed or blocked must-have means "not finished", however much else works.
- Say "checked on my computer" when that is what happened. Local proof is not proof for staging or live.
- Do not hide a weak point in the last line. If it would change the user's decision, it goes to the top.
- When the evidence is complete, say it plainly. Too much caution also misleads.

## 9. Finish

Ask how the user wants to finish. Merge, push, pull request, release and deleting are their decision, unless they already gave it. For work on a branch or in a separate working copy, load `references/finish-branch.md`: it has the choices, the checks after a merge, and how to clean up without losing files. Before anything goes to real users, load `references/launch.md`.

## Before saying done

- [ ] The list was made from the request, and every row has a result: checked, not done or not checked.
- [ ] Every "checked" has a run on the current version, and I read its output.
- [ ] The real flow was used from the user's side, not only through tests.
- [ ] At least one boundary, one wrong and one not-allowed case was tried where they apply.
- [ ] Every important new test was seen failing, and the file was restored exactly.
- [ ] No test, limit or warning was weakened to get a pass.
- [ ] The report separates done, not done and not checked, and names what was not real.
- [ ] No merge, push, release or delete happened without the user's yes.
