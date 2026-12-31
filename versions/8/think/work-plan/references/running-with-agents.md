# Running a plan with other agents

You stay responsible for the plan, the order and the result. Agents get single tasks. If you cannot start other agents, do the tasks yourself in order and make one separate review pass at the end.

## 1. Is it worth it?

| Situation | Way |
|---|---|
| Few tasks, or each task depends closely on the last one | Do it yourself; one fresh reviewer at the end |
| Many tasks, long work, or a mistake would be expensive | One new agent per task, a review after each, one review of everything at the end |
| Two or more independent problems or tasks | In parallel, one agent each |
| Failures that may share one cause | One agent first; parallel work would fix the same thing twice |
| The same tiny edit in many files | One agent for the whole batch |

Every agent starts from zero and costs tokens and time. "More agents" is not a goal.

## 2. Before starting parallel work

All of these must be true:

- Each task has its own list of files, and no file is in two lists.
- Every interface between them is already written down, with exact names and errors.
- They do not share a database, port, account or lock file, or each has its own copy.
- Each works in its own copy of the project (for example a git worktree) if the tool allows it.
- You know who joins the results and which test proves that they fit.

If one point fails, run them one after the other. Agents that only read and report can always run in parallel.

## 3. The brief

The agent does not know the conversation. Give it only what it needs; long history makes it slower and less exact.

```markdown
Task: T02 The endpoint cancels only my own booking
Where it fits: second of five tasks; the page (T03) will call this endpoint.
Read first: <plan file>, header and T02 only.
Files you may change: src/bookings/routes.ts, tests/cancel-route.test.ts
From earlier tasks: `canCancel(booking, now): boolean` in src/bookings/cancel-rule.ts
Decided already: another member's booking answers 404, not 403.
Limits: no new packages, no commits, no edits to other files. Report other problems, do not fix them.
Do not start further agents.
Proof: `npm test -- cancel-route`
If something is unclear or the task needs a design decision: stop and ask. A stopped task is better than a guess.
Report: status, files changed, command and last lines of its output, decisions, doubts.
```

For a failure to investigate, add the exact error text and how to reproduce it. Say "find the cause; do not only raise the timeout".

If you can choose the model: a small fast one for a fully specified edit in one or two files, a medium one for work across files and for reviews, the strongest for design and for the final review. A cheap model that needs three attempts is not cheap.

## 4. Handle the report

| Status | You do |
|---|---|
| Done | Look at the real change, not only at the report. Then review. |
| Done, with doubts | Settle doubts about correctness or scope before the review. |
| Needs information | Answer completely and send the task again. |
| Blocked | Change something: more context, a stronger model, a smaller task or a corrected plan. The same request again gives the same result. |

"All tests pass" in a report is a claim. Check that the change exists, that it touches only the allowed files, and run the proof yourself at the next checkpoint.

## 5. Review each task

Use a new agent that did not write the code. Give it the brief, the change and the project rules. Ask for two separate answers:

1. Does it do what the task says: nothing missing, nothing extra?
2. Is it well made: correct, tested, readable, safe?

Do not tell the reviewer what to ignore or how serious something may be. If you expect a false alarm, let it come and judge it afterwards. For the review itself, `code-review` has the method.

Sort the findings by what a user would get, not by the label:

- **Must fix** (wrong result, lost data, security, missing requirement): goes back.
- **Small**: into the log for the end. Not into the loop.
- **Reviewer is wrong or lacks context**: note why the code stands.

**The repair loop has a limit.** Rounds 1-3: the same agent repairs, reruns the tests that cover the change and shows the output; the reviewer checks only the repair. Rounds 4-5: a new, stronger agent gets the findings and what was tried. After round 5, stop: the problem is in the task or the design, so re-plan it.

## 6. Join the results

1. Compare file lists. Two agents changed the same place: resolve it by the spec, not by who finished last.
2. Join one result at a time and run the affected tests each time. If you join all at once, you cannot see which one broke it.
3. Run the complete build, all tests and the main flow on the joined version. Parts that pass alone can fail together.
4. Look for the same mistake in every result: agents with the same brief make the same error.

## 7. Final review

One fresh reviewer, the strongest available, reads the complete change against the spec, together with your decision list and the cases the spec does not name. Collect all findings and repair them in one pass, each with a test that failed first. Then continue with `verify-done`.

If nobody but you can review, make it a separate pass with the spec open, and say in the report that the author reviewed their own work.
