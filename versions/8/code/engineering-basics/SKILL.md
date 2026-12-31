---
name: engineering-basics
description: >-
  Short, exact answers and defaults for everyday engineering topics: SQL execution order and traps, indexes and query
  plans, transactions and races, caching strategies, expiry and stampedes, timeouts and retries, session versus JWT,
  finding what is slow. Use when the user asks how one of these works, compares two of them, prepares for a technical
  interview, or needs a safe default while coding. Not for class design and patterns (`oop-design`), splitting
  services (`architecture`), login and attack protection (`secure-code`) or a failing program (`root-cause`).
  （SQL 順序、索引、交易、快取、快取雪崩、JWT、session、重試、技術面試、工程速查）
---

# engineering-basics

Goal: a correct answer in a minute, or a safe default for the code at hand, with the trap that people usually miss.

## Scale it

- **Concept question**: answer first in one or two sentences, then one small example and the main trap. Stop there.
- **Interview practice**: the answer, a concrete example, what it costs, when you would not use it. Then ask one follow-up question.
- **Real work**: use the section as a checklist, and prove it on the user's own engine and data. Engines differ; say which one an answer is for. If a version matters, look it up.

## SQL: the order it is evaluated

Written `SELECT … FROM … WHERE …`, but logically evaluated:

```
FROM + JOIN → WHERE → GROUP BY → HAVING → SELECT (window functions) → DISTINCT → UNION → ORDER BY → LIMIT
```

- `WHERE` cannot see `SELECT` names, aggregates or window results. Filter those in `HAVING`, or in an outer query.
- `ORDER BY` can use `SELECT` names. Names in `GROUP BY` and `HAVING` depend on the engine: PostgreSQL allows them in `GROUP BY`, not in `HAVING`.
- Filter rows in `WHERE`, groups in `HAVING`: fewer rows to group.
- This is the meaning, not the work plan. The engine may do it in another order if the result is the same.

Example: customers with more than two paid orders, best first.

```sql
SELECT customer_id, COUNT(*) AS orders, SUM(total) AS spent
FROM orders
WHERE status = 'paid'
GROUP BY customer_id
HAVING COUNT(*) > 2
ORDER BY spent DESC
LIMIT 10;
```

Traps:

| Trap | Result | Do |
|---|---|---|
| Condition on the right table of a `LEFT JOIN` placed in `WHERE` | Rows without a match vanish | Put it in `ON` |
| `NOT IN` with a list that holds a `NULL` | No rows at all | `NOT EXISTS` |
| `= NULL` | Never true | `IS NULL` |
| `COUNT(column)` | Skips `NULL` | `COUNT(*)` for rows |
| Joining two one-to-many tables, then `SUM` | Rows multiply, sums too high | Aggregate each table first |
| `LIMIT` without a unique `ORDER BY` | Rows repeat or go missing between pages | Add the id as last sort key |
| A large `OFFSET` | Reads and throws away all rows before it | Continue from the last key: `WHERE id > ?` |
| One query per row in a loop (N+1) | Slow as data grows | One join, or one query with all ids |
| Values pasted into the query text | Injection | Parameters, always |

## Tables, indexes, query plan

- Start in third normal form: each fact in one place. Copy data only for a measured need, and say who keeps the copy right.
- Let the database hold the rules that must never break: `NOT NULL`, `UNIQUE`, foreign key, `CHECK`.
- Index the columns that you join, filter and sort by. Check foreign keys: PostgreSQL does not index them by itself, MySQL (InnoDB) does.
- A combined index `(a, b)` serves `a` and `a, b`, seldom `b` alone. Put columns compared with `=` before those with a range.
- A function on the column (`lower(email)`) or a leading wildcard (`'%son'`) cannot use a plain index.
- Each index slows writes and takes space. Remove unused ones; ask first.
- Read the plan before and after on realistic data: `EXPLAIN` in general, `EXPLAIN ANALYZE` in PostgreSQL. The latter **runs** the statement, so wrap a write in a transaction that you roll back.
- Migrations: with a tested way back. On a live system expand, move the data, then contract, so that old and new code both work in between.

## Transactions and races

- A transaction makes several writes all or nothing. Keep it short; no network calls inside.
- The usual default, read committed (PostgreSQL), still allows a lost update: two requests read 10, both write 9. Fixes, simplest first:
  1. One atomic statement: `UPDATE stock SET left_over = left_over - 1 WHERE id = ? AND left_over > 0`, then check that one row changed.
  2. A version column: `… WHERE id = ? AND version = ?`; no row changed means somebody was faster.
  3. `SELECT … FOR UPDATE` to lock the row; lock in the same order everywhere, to avoid deadlocks.
  4. Serializable isolation, plus code that runs the **whole** transaction again when the database refuses it.
- "Check, then insert" always has a gap. A unique constraint closes it; handle its error.

## Caching

First ask whether a better query or index removes the need. A cache adds a second truth.

| Strategy | Path | Fits | Price |
|---|---|---|---|
| Cache-aside | Read: cache, else database, then fill. Write: database, then **delete** the entry | The default; many reads | First read is slow; short stale moment |
| Write-through | Write cache and database together | Reads right after writes | Slower writes; fills with unread data |
| Write-back | Write cache, database later in batches | Very many writes | Data is lost if the cache dies |
| Write-around | Write the database only; fill on read | Rarely read after writing | First read is slow |
| Refresh-ahead | Reload just before expiry | Few, hot, predictable keys | Work for keys that nobody asks for |

- Order on write: database first, then delete. The other way round, a reader can put the old value back.
- **Expiry**: as long as the user can accept old data, not longer; seconds for stock, hours for a country list. Always set one, also when you delete on write: it repairs missed deletes. Add 10-20 % random spread, so that keys filled together do not end together.
- **Stampede**: a hot entry ends and every request goes to the database at once. Let one request load while the others wait for it (below), refresh early, or serve the old value during the reload. Across servers use a short lock in the shared cache.
- **Key**: everything that changes the answer: user or tenant, language, page, format version. A missing user in the key shows private data to others.
- Cache "not found" briefly, so that missing ids do not hit the database each time. Do not cache errors.
- Limit the size, watch the hit rate, and make sure the program works, slower, without the cache.

One load per key inside one process, `src/single-load-cache.ts`:

```ts
type Entry<T> = { value: Promise<T>; until: number };

export function singleLoadCache<T>(load: (key: string) => Promise<T>, lifeMs: number, now = Date.now) {
  const entries = new Map<string, Entry<T>>();
  return {
    get(key: string): Promise<T> {
      const found = entries.get(key);
      if (found && found.until > now()) return found.value;
      const entry = { value: load(key), until: now() + lifeMs * (0.9 + Math.random() * 0.2) };
      entries.set(key, entry);
      entry.value.catch(() => { if (entries.get(key) === entry) entries.delete(key); });
      return entry.value;
    },
    drop: (key: string) => entries.delete(key),
  };
}
```

It has no size limit; add one if keys come from users.

## Calls to other services

- Set a time limit on every call, for connecting and for the answer. Many clients have none by default. Base it on the slow end of measured times, not on a guess.
- Retry only what may pass (timeout, connection lost, 429, 502-504), never a wrong request (400, 401, 403, 404).
- Retry in **one** layer. Three attempts at each of three layers are 27 calls to a service that is already in trouble.
- Wait longer each time, with a cap and randomness; honour `Retry-After`; stop after a few attempts.
- After a timeout you do not know whether it worked. Retry a write only if repeating is harmless: send an idempotency key that stays the same for all attempts, and let the receiver remember it.
- Messages from queues and webhooks can arrive twice or in the wrong order. Store the handled ids.

## Sessions and JWT

- **Session**: the browser holds a random id, the server holds the data. Easy to end at once; several servers need shared storage. Good default for a normal website.
- **JWT**: the token carries the data and a signature, so any service with the key can check it without a lookup. Ending it early needs extra work.
- Form: `base64url(header).base64url(payload).base64url(signature)`. HS256: one shared secret signs and checks. RS256 and ES256: a private key signs, the public key checks, so checkers cannot create tokens.
- The signature proves that nobody changed it. It hides nothing: anyone can read the payload.
- Checking rules, storage, refresh and logout: `secure-code`.

## Something is slow

1. Say which action, how slow, how slow it may be. Measure the middle and the slow end (p50, p95), not one run.
2. Find where the time goes: a profiler, the query log, the network panel. Do not guess.
3. Change one thing, measure the same way again, keep it only if it clearly helps.
4. Usual finds, in order: too many queries, missing index, too much data sent, calls one after another that could run together, slow code last.

## Where the rest lives

| Topic | Skill |
|---|---|
| Classes, SOLID, design patterns, restructuring | `oop-design` |
| One application or several services, public API shape | `architecture` |
| Writing tests | `test-first` |
| Finding the cause of an error | `root-cause` |
| Login, tokens, secrets, attacks | `secure-code`; bots on public forms `bot-protection` |
| Git, packages, pushing code | `coding` |

## Before saying done

- [ ] The answer names the engine, language or version it holds for, if that matters.
- [ ] SQL was run on a small set with known results, including `NULL`, no match and duplicates; or you say that it was not run.
- [ ] A speed claim has a number before and after, measured the same way.
- [ ] A cache has a key that includes the user where needed, an expiry, and a rule for deleting.
- [ ] A retried write is safe to repeat.
