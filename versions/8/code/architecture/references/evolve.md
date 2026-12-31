# Changing a running system in safe steps

Load when replacing, splitting, moving or removing something that is in use, or when changing a live database.

## 1. Is it worth it?

Write down what hurts today, measured, and what the change will bring, as a number. Compare with: a small repair, moving only the painful part, doing nothing for a year. "Old" is not a reason. A full rewrite that delivers only at the end is nearly always the wrong choice: the old system keeps changing meanwhile, and its hidden rules are found on the last day.

## 2. Find what depends on it

Use evidence, not folder names: calls and imports, routes, database users and queries, scheduled jobs, exports, spreadsheets that connect directly, access logs over a **full business cycle** (month end, year end).

| Area | Question |
|---|---|
| Code | Which entry points, callers and generated files? |
| Data | Which tables, old records, formats, caches, stored keys? |
| Interfaces | Which consumers, also outside the company? |
| Tests | What proves that behaviour stayed the same? |
| Operation | Order of release, monitoring, permissions, scheduled jobs? |
| Undo | What can be reversed, until when, and what is final? |

Mark unknowns "not verified". An unknown consumer of something you want to remove is a stop sign.

Before changing it, record today's behaviour, odd cases included, in tests that run against the old and the new part.

## 3. Pick the way

| Situation | Way |
|---|---|
| Replace a system behind an address or interface | **Step by step replacement**: put a switch in front, move one function at a time, remove the old part when it gets no traffic |
| Callers cannot change now | **Adapter**: old interface, new inside |
| New logic must give the same results | **Run both**: the old one answers, the new one runs beside it without side effects, differences are logged |
| Untangle one large codebase | **Module first**: interface inside the program, stop direct table access, only then consider a separate service |
| Change a database in use | **Expand and contract**, below |

Order: begin with a part that changes often but does little damage if wrong. It teaches the path cheaply. The riskiest part comes second or third, not last.

Each step: works in production by itself, brings something, can be switched back quickly, and has a number that says "go on" or "go back" (for example error rate not more than 0.1 points above the old one for 48 hours). Move traffic 1% → 10% → 50% → 100%, with a wait that covers the busy hours. Releasing and switching need the user's go-ahead.

## 4. Expand and contract

During a release, old and new code run at the same time. A column that is renamed in place breaks one of them. So never change in place; add, move, then remove.

Example: `name` becomes `full_name`.

| Step (each its own release) | State | Undo |
|---|---|---|
| 1. Add `full_name`, empty allowed | old code ignores it | drop the empty column |
| 2. Code writes both | reads still use `name` | switch the code back |
| 3. Fill old rows in small batches | both complete; compare counts and samples | run again |
| 4. Read `full_name`, still write both | wait at least one busy cycle | switch reading back |
| 5. Stop writing `name` (allow empty first if it was required) | `name` gets outdated | only with a back-fill |
| 6. Drop `name` | final | restore from backup only |

- Adding is safe at any time. Removing is a separate, later release, after a search and the query log show no reader.
- Small batches, with pauses, that can restart where they stopped. One statement over millions of rows locks the table.
- Build indexes on large tables in the mode that does not block writing, if the database has one.
- A new required rule: add it unchecked, clean the old rows, then check it.
- Test the migration and the way back on a copy with realistic size, and note the time. A way back restores the **shape**, not lost data: make a backup before step 6 and try restoring it.
- Two writers during a move: decide which side wins, and compare both regularly until the end.

Moving to another database or service works the same way: copy old data, follow changes, compare, switch reading, switch writing, keep the old one read-only for an agreed time, remove.

## 5. Removing something

1. A replacement exists, works in production and covers the important uses. Without one, only announce.
2. Choose: **voluntary** (stable, cheap to keep) with advice and a guide; or **required** (security risk, blocks others, too expensive) with a date, tools and help.
3. The owner of the old part moves the users or gives them a compatible path. An announcement alone moves nobody.
4. No new features in the old part from now on.
5. Show from logs that nobody uses it, over a full cycle. If unsure, switch it off for a short, announced time and watch who calls.
6. Remove code, tests, settings, jobs, permissions, keys, documentation and the notice itself, after the user agrees.

A part without an owner that others still use needs a decision: name an owner, or plan its end.

## 6. Speed problems

Do not redesign for speed before measuring.
1. Measure the whole path for the slow action (95th percentile, real load), and find where the time goes.
2. Usual causes, in this order: one query per row, missing or unusable index (read the query plan), too much data returned, calls one after another that could run together, waiting for a connection, work that belongs in the background.
3. Change one thing, measure in the same way, repeat to see the normal variation. No clear gain → take it out again.
4. Change the structure (cache, read copy, extra service) only when the simple repairs are measured and not enough.

A larger connection pool often only moves the queue into the database: instances × pool size must stay below the database limit.

## 7. After the change

- [ ] The number from step 1 was measured again: better, or the change is reconsidered
- [ ] Old and new results were compared, and differences are explained
- [ ] No traffic, job or permission still points to the old part
- [ ] Switches, double writing, adapters and copies that were temporary are gone, or have an owner and a date
- [ ] What was actually changed matches the plan; extras are named
- [ ] Decision record and diagram show the new state
