---
name: architecture
description: >-
  Choose the shape of a system and record why: parts and boundaries, who owns which data, sync or
  async, failure behaviour, API contracts, and a safe path from today's system. Use when asked "how
  should we structure this system", "monolith or microservices", "which database", "queue or direct
  call", "design this API", "will it scale", "replace the old system", "write an ADR", or before any
  choice that is costly to reverse. Not for what the business needs (systems-analysis), classes inside
  one codebase (oop-design) or producing the document file (tech-doc)
  (系統架構、架構設計、微服務、技術選型、API 設計、資料庫遷移、架構決策、ADR、擴充性).
---

# architecture — choose the shape, write down why

Goal: the simplest structure that meets measured needs, with every costly decision recorded together with what would change it. An architecture is good when the next likely change touches one part, and when a failure in one part does not take down the rest.

## Scale it

| Task | Do |
|---|---|
| One decision (library, database, queue or not) | Step 1 for that decision only, then one decision record (step 7) |
| New endpoint or interface between two parts | Step 5 and [references/contracts.md](references/contracts.md) |
| New system, or a large new part | Steps 1 to 8, two to four pages |
| Existing system hurts | Step 2 first, then [references/evolve.md](references/evolve.md) |

A decision that can be undone in a day needs no process: pick the ordinary option and go on. Spend the time on what is hard to undo: data model, ownership of data, public interfaces, sign-in, hosting, splitting into services.

## 1. Quality needs as numbers

Words such as "fast" and "scalable" cannot decide anything. Get numbers from the user, from logs, or state an assumption and mark it.

| Quality | Ask for | Example |
|---|---|---|
| Load | users, requests per second at peak, growth in 12 months | 40/s peak, 3× in a year |
| Speed | 95th percentile for the key action | search under 300 ms at 40/s |
| Availability | allowed downtime per month, and at which hours | 45 min, not 9–18 on weekdays |
| Data loss and recovery | how much may be lost, how fast back | 5 min lost, back in 1 h |
| Correctness | what must never be wrong or double | never charge twice |
| Data size and lifetime | rows now, growth, how long kept, which law | 2 M orders, 7 years |
| Change | what changes most often, who changes it | price rules, weekly |
| Limits | team size, skills, budget, deadline, required platform | 2 people, no night duty |

Choose the **three** that matter most and order them. They conflict (more consistency costs availability, more speed costs simplicity), and the order settles the later arguments. Write one scenario for each: *when* 40 searches per second arrive, *the system* answers 95% in under 300 ms, *measured by* a load test.

Quick estimate before any scaling idea: requests per second × time per request = requests in progress; rows × row size = storage; calls × price = monthly cost. One ordinary server and one database carry most systems much further than expected.

## 2. Look at what exists

Read the real code, settings, schema and traffic, not only the diagram. Note: parts and what calls what; where each kind of data is written, and by whom; what breaks or slows down today, with evidence; conventions and earlier decision records. Follow an existing sensible pattern unless one of the three qualities says otherwise. Mark what you could not check as "not verified".

## 3. Boundaries

Split by **what changes together and who owns it**, not by technical layer. A good boundary: one reason to change, one owner, few and stable calls across it, and it can be explained in one sentence without "and".

Test a proposed boundary with the last ten changes (or the next five expected ones). If most of them touch both sides, the line is in the wrong place.

**Start with one deployable program with clear modules inside.** Split a part into its own service only for a reason you can point to:
- it needs a very different scale or hardware, shown by numbers;
- separate teams block each other's releases;
- it must keep running when the rest fails, or needs stronger isolation;
- it needs a different technology for a proven reason.

The price of each split: network failures, data that is briefly out of step, versions that must work together, tracing, more to operate. "Cleaner code" is not a reason; modules give that for free. Two services that must be released together, or that share tables, are one service with extra failures.

**Direction of dependencies.** Business rules know nothing about the web framework, database or suppliers. The outside depends on the inside; the inside states what it needs as an interface, and an adapter fulfils it. Put an adapter around anything likely to be replaced or hard to test (payment, mail, AI model, storage). Do not wrap everything: an interface with one simple implementation and no test need is only extra reading. No cycles between modules; enforce this with an import check in the tests. The inside of a module: `oop-design`.

## 4. Data

- **One owner per fact.** Exactly one part writes it. Others ask the owner or keep a copy that is marked as a copy, with its allowed age. Two writers for one fact is the most common cause of data that nobody can explain.
- **State the consistency per action.** Must the user see it at once (own order, balance, permission), or is a delay fine (statistics, search)? Write the allowed delay as a time.
- Keep what must be true together in one transaction, inside one owner. If a rule needs a transaction across two services, move the boundary.
- **Default store: one relational database.** Add another kind only for a need it cannot meet, shown with a measurement. Every additional store brings backup, access control, monitoring and copies that drift.
- **Save and publish.** Writing to the database and then sending a message can fail between the two. Write the message into an outbox table in the same transaction, and let a worker send it.
- **Steps across parts**: list each step, its undo step, and who watches a half-finished process. Some steps cannot be undone (a sent mail): put them last.
- A cache is a copy: name its key (including user, tenant and language if the answer depends on them), its maximum age, and what empties it. Do not cache balances, rights or stock at checkout.
- Decide deletion and retention now; they are hard to add later.

## 5. Communication and contracts

| Use | When | Price |
|---|---|---|
| Direct call inside the program | same deployable | none; the default |
| Request and answer over the network | the caller needs the result now | the caller is down when the other is down |
| Job queue | slow or retryable work, the user need not wait | status display, repeats, stuck jobs |
| Event ("order paid") | several parts react, the sender need not know them | hard to follow, order and repeats |

Five calls in a row at 99.9% each give about 99.5%. Shorten chains before adding retries.

Queues deliver **at least once**. Every receiver must accept the same message twice without a second effect.

Define the contract before the code on both sides: one file that a machine can check, owned by one person. How to design it, errors, paging, idempotency and versions: load [references/contracts.md](references/contracts.md) when you design or change an interface that another part, team or customer uses.

## 6. Failure

For each connection to something outside the program, fill in one row. An empty cell is an open decision.

| Dependency | Slow or down: the user sees | Time limit | Retry | Half-finished work | Noticed by |
|---|---|---|---|---|---|
| Payment provider | order saved as "payment pending" | 5 s | no blind retry; ask for the state first | check job every 5 min | pending > 15 min |

- Every network call has a time limit, shorter than its caller's limit.
- Retry only what is safe to repeat, two or three times, with growing and random delay, and at **one** layer only. Three layers with three tries each send 27 calls to a system that is already struggling.
- A call has three results: worked, failed, **unknown**. After a timeout, look up the state before you act again.
- Limit every queue, pool and list. Decide what is refused first when it is full.
- Isolate: a slow report must not use up the connections that sign-in needs.
- Name each single point of failure and say whether it is accepted.
- A backup counts only after a restore was tried.

Threats and access rules: `secure-code`.

## 7. Decide and record

Compare **at least two real options, one of them "keep it as it is" or the most boring one**, against the three qualities, plus cost to build, cost to run and cost to undo. Recommend one. A comparison table without a pick leaves the work to the user.

If one fact would settle it (speed, a limit of a product, a price), test that fact with a small throwaway trial or read the current official documentation instead of arguing. Product facts from memory are assumptions; mark them.

Decision record: one per decision, readable in two minutes. Use the place, numbering and headings the project already has; otherwise propose `docs/decisions/0001-short-title.md`.

```
# 0007: Reports run as background jobs in the main program
Status: proposed | accepted | replaced by 0012       Date: 2026-03-02

Context: Monthly reports take 40–90 s and block 1 in 8 web workers. Two developers,
one server. Order of needs: simple to run, correct numbers, speed.
Decision: A job table in the existing database; a worker process from the same codebase.
Rejected:
- Separate report service: own deploy and copied data, no gain at 200 reports a day.
- Message broker: one more system to run; the job table carries this load many times over.
- Leave it: sign-in slows down at month end (measured: 95% at 4.1 s).
Consequences: + web stays fast, + one database. − users wait for a notice, − we handle
stuck jobs ourselves.
Change this when: more than 5,000 jobs a day, or another team owns reports.
Check: month-end sign-in under 500 ms at the 95th percentile.
```

"Change this when" is the most useful line: it turns later debate into a look at a number. Never rewrite an accepted record; write a new one that replaces it. For a decision made long ago, mark the reasons as reconstructed. Show the draft to the user; "accepted" is their word.

## 8. Hand over the design

1. The three ordered needs with numbers, and the assumptions.
2. One diagram of the parts and their connections, with direction and kind (call, queue, copy). A second one for the most important or riskiest flow. A diagram without words on the arrows explains little.
3. Table of parts: job in one sentence, owns which data, owner.
4. Contracts, failure table, decision records.
5. How it is released, watched and undone. The path from today's state in steps that each work on their own.
6. Open questions, with who decides.

Then test it on paper: walk through one normal flow, one failure and one likely change, part by part. Fix what gets stuck. The Word or Markdown file itself: `tech-doc`. The task list: `work-plan`.

## Warning signs

- Structure chosen for a size nobody expects in the next 12 months
- A technology chosen first, reasons found afterwards
- A "shared" or "common" module that everything depends on and everyone changes
- Two parts writing one table; a service that is only a thin cover over another
- "We will add monitoring, backups or deletion later" for data that matters
- A big rewrite with no useful result before the end

## Before saying done

- [ ] The three most important qualities are ordered and have numbers or marked assumptions
- [ ] Every part has one job, one owner, and a list of the data that only it writes
- [ ] No dependency cycle; business rules do not import framework, database or supplier code
- [ ] Every outside connection has a row in the failure table with no empty cell
- [ ] Every repeated message or request is safe, and the mechanism is named
- [ ] Each costly decision has a record with rejected options and "change this when"
- [ ] The simplest option was compared, and the reason against it is a number or a hard limit
- [ ] The path from today works step by step, and each step can be undone or is marked as final
- [ ] Facts about products were checked in current sources, or marked "not verified"
