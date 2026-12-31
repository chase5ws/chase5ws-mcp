---
name: work-plan
description: >-
  Turn an agreed spec or clear goal into small ordered tasks (files, dependencies, what can run in parallel, how
  each is proven, checkpoints, risks), then carry it out and re-plan when reality differs. Use when the user says
  "make a plan", "break this down", "what are the steps", "split this between agents", "continue the plan", or
  when work spans several files or sessions. Not when the goal is still unclear (`requirements-spec`), for ranking
  separate projects (`decision-help`), or for the final proof (`verify-done`).
  （計畫、拆任務、步驟、排順序、分工、平行處理、實作計畫、照計畫做、里程碑）
---

# work-plan

Goal: a list of small tasks that someone who has never seen the conversation could carry out in order, with proof after each one. Then finish it without losing track.

A plan records the decisions that the builder cannot make alone: which files, which names, which values, which order, which proof. It does not contain the finished code.

## Scale it

| Work | Plan |
|---|---|
| One file, obvious change | None. Do it, prove it. |
| 2-3 steps in one sitting | A numbered list in your reply: step, file, proof. Continue without waiting if the request was already clear. |
| Several files or a new feature | Task list with the fields below. The user sees it before you start. |
| Several sessions, people or agents; or data moves, money, login | Written plan file from `references/plan-template.md`, with a progress log and a way back for each risky step. |

If you cannot say what "finished" looks like, stop and use `requirements-spec`. A plan built on a guess only makes the guess look official.

## 1. Read before planning

Change nothing while planning.

- Read the spec. Copy its hard rules (versions, limits, exact texts, names) word for word into the plan. They apply to every task.
- Find how the project already does similar things, and its real commands for build, test and check.
- Look for an unfinished plan. The same work: update it. Different work: ask before replacing it, because its open tasks may exist nowhere else.
- List what you do not know. Settle an unknown now if you can by reading or a small test. If not, make it an early task with a clear question and a time limit.

## 2. Map the pieces

Write down the files to create or change, with one responsibility each, and what needs what. Follow the structure of the project; do not rearrange it unless the spec asks for that. For new modules with real design choices, use `architecture` or `oop-design` first.

## 3. Cut into tasks

**Cut through the layers, not along them.** "All tables, then all endpoints, then all screens" shows a problem only at the end. "A member can cancel (data + endpoint + button)" can be tried after one task.

Two exceptions:

- **Contract first.** When two sides will be built in parallel, task 1 fixes the interface (names, types, errors). Both sides then build against it, and a later task joins them for real.
- **Risk first.** What might not work at all comes before what surely works. Failing in task 1 is cheap.

A task has the right size when:

- it ends with something that can be tried or tested by itself;
- the system still builds and works after it;
- a reviewer could reject it and still accept its neighbour;
- it touches about 1-5 files and needs at most three acceptance points;
- its title needs no "and".

Put setup, configuration and documentation inside the task that needs them. Put many tiny edits of the same kind into one task.

Every task has these fields:

```markdown
### T03 Member can cancel from the booking page
Covers: FR-01, AC-01, AC-02
Needs: T01
Files: change src/bookings/service.ts; change src/pages/booking.tsx; test tests/cancel.test.ts
Uses: `canCancel(booking, now): boolean` from T01
Gives: `cancelBooking(id, memberId): Result<Booking, "too_late" | "not_found">`
Do: button on own future bookings; "Too late to cancel online" when refused
Proof: `npm test -- cancel` -> AC-01 and AC-02 tests pass; click through once as a member
Not here: freeing the slot (T04)
```

**Uses** and **Gives** matter most when somebody else builds the next task: these two lines are how they learn the exact names.

Write each task so that only one reasonable thing can be built from it:

- Too little: "handle edge cases", "add validation", "write tests", TBD. These decide nothing. Name the case and the expected result.
- Too much: complete function bodies that the names and tests already determine. Give code only for a formula or algorithm that cannot be guessed, or for exact text. If the plan is much longer than the spec, you are writing the program inside the plan.

For new behaviour, the first step of a task is a test that fails (`test-first`).

## 4. Order it and mark what is parallel

1. What others need comes first. Then the riskiest. Then by value to the user.
2. Tasks may run in parallel only if they share **no file, no unfinished input and no shared state** (database, port, test account, config).
3. Always in sequence: stored-data changes, edits to shared config, and anything that needs the result of another task.
4. Put a checkpoint after every 2-4 tasks and before every step that is hard to undo: run everything, try the main flow, compare with the spec. Say which checkpoints wait for the user; the others do not.

Show it in one block:

```text
T01 rule ──► T02 endpoint ──► T03 button ──► [CHECK A: cancel works]
         └─► T04 free slot (parallel with T02: different files)
T03, T04 ──► T05 notice email ──► [CHECK B: user tries it]
```

## 5. Risks and the way back

List only risks that would change the plan: what could go wrong, how you would notice, what you do then. For every step that changes stored data, an interface others use, or a live system, write the way back **before** the step. If there is no way back, say "no way back" in the task title line and make it a user checkpoint.

## 6. Check the plan, then show it

- **Coverage:** every requirement and criterion has a task. Every task has a requirement, or a stated reason to exist.
- **Names:** what T03 uses is exactly what T01 gives. `clearItems` in one task and `clearAllItems` in another is a bug.
- **Order:** no task needs something that comes later.
- **What the spec forgot:** name up to five inputs or failures that would most likely hurt a real user and that no test covers. Give each one a test in the task that owns that code.
- **Clean start:** could someone do T04 with only the plan header and T04?

Show the user: the goal, the task list, what is parallel, the risks, the open decisions and where you will wait for them. Get a yes before building, unless they already told you to go through to the end.

## 7. Carry it out

One task at a time:

1. Read the task again in the plan. Your memory of it is a summary; the plan has the exact values.
2. Do it. Touch only what it needs. Write other problems down under "Noticed, not touched".
3. Run its proof, read the output and compare it with what the plan expected. Wrong code: find the cause (`root-cause`), do not bend the test. Wrong plan: see step 8.
4. Tick it off and write one line in the progress log: result, proof, decisions made. Save the work in version control only if the user allowed commits; then one commit per task.

Do not write more than about 100 lines without running something. Do not ask "shall I continue?" after each task: the user approved the plan. Stop only for:

- something destructive or hard to undo;
- a security-sensitive action;
- an effect outside this work (publish, send, pay, push to a shared place);
- a planned user checkpoint;
- a plan so wrong that every way forward is a guess.

For everything else, decide, note `Decision: <what> - <why> - <cost if wrong>`, and go on. List all decisions in the final report. A decision that the user never hears about is one they cannot correct.

Load `references/running-with-agents.md` before you hand tasks to other agents, or when somebody asks to do things in parallel.

**Long work:** the log is the memory, not the conversation. After a break or a summary, read the plan, the log and the real state of the files before doing anything. Never redo a task that the log shows as finished; check it instead.

## 8. Re-plan when reality differs

Trigger: a proof fails twice for the same reason, an assumption turns out to be false, a task grows past twice its size, or the user changes the goal.

- Stop and say what was learned. Adding a workaround on top hides it.
- Compare the **current state** with the spec, not with the ticks. For each requirement: missing, partly there, contradicts the spec, or built but never asked for.
- Add new tasks with new numbers. Keep finished tasks and old numbers as they are. Mark dropped tasks "dropped: <reason>".
- If the spec itself must change, go back to `requirements-spec` for that part and get the user's yes.
- If the same part needs a third re-plan, the approach is probably wrong. Show the user the choice between approaches.

When all tasks are ticked, the work is built but not yet proven. Continue with `verify-done`.

## Before saying done

For the plan:

- [ ] Every requirement maps to a task, and every task has files, needs and a proof that can be run.
- [ ] No task has "and" in its title, more than about five files, or an empty phrase such as "handle errors".
- [ ] Parallel tasks share no file, no input and no state.
- [ ] Risky steps have a way back and a user checkpoint.
- [ ] No unfinished plan was overwritten without asking.

For the work:

- [ ] Every ticked task has its proof in the log.
- [ ] Decisions, dropped tasks and "noticed, not touched" items are in the report.
- [ ] `verify-done` was run before the word "done" was used.
