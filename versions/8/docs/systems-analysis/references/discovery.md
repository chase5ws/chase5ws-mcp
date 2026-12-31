# Finding facts, and finding what breaks the rules

Part A: getting facts from people. Part B: from an existing system. Part C: situations that break rules. Load it for the part you need.

## A. From people

| Way | Good for | Trap |
|---|---|---|
| Interview | Goals, fears, exceptions | People describe the official process |
| Watching the work | Real steps, workarounds | They behave better while watched; watch twice |
| Documents, forms, spreadsheets | Fields, rules, codes | May be out of date; ask when it was last used |
| Data sample | How often, unusual values | Contains personal data: use counts or masked rows |
| Workshop | Work across departments, conflicts | The loudest person wins; collect written input first |
| Prototype | "I know it when I see it" | Seen as finished; say it is thrown away |

You often cannot talk to these people yourself. Then hand the user a question list for each person, and say which answers change the analysis.

Questions that find more than "what do you need?":

- Tell me about the last time this went wrong. What did you do then?
- What do you write down outside the system, and why?
- Who do you call when it does not work? What do they do?
- What must never happen?
- Which case is rare but takes hours?
- What happens at month end, on holidays, when you are ill?
- If only one thing changed, what should it be?

### Event timeline (when nobody knows the whole story)

Works as a workshop, or alone on a written description.

1. Write everything that happens in the business as a past-tense event: "Item lent", "Reminder sent". Do not order or discuss them yet.
2. Put the events in time order. Merge duplicates. Ask about the gaps: what must have happened between these two?
3. Mark every disagreement or question as a **hot spot**. These are the most valuable result, so do not solve them on the spot.
4. Mark the few events after which everything is different ("Contract signed"). They are often borders between areas.
5. Per event add: which command caused it, which actor or rule gave the command, what information they needed to decide, which outside system took part.
6. Read the story backwards from the end: could this event happen without the one before?

Results: commands become use cases, "whenever X, then Y" becomes business rules, the information needed becomes requirements and data, hot spots become open questions. Without someone who knows the business, the result is a guess: mark it *assumed*.

## B. From an existing system

1. Choose one slice: a flow, a module or a complaint. About 15 files or 2,000 lines is what one pass can cover well. Split bigger ones.
2. Read in this order: README and existing docs, routes or screens, data model and its change history, scheduled jobs, outside calls, permission checks, tests. Tests often hold the only written rules.
3. Follow one request from entry to stored data and back.
4. Write what you find as observations, each with a place:

| ID | Observed behaviour | Where | Intended? |
|---|---|---|---|
| OBS-LOAN-001 | When a loan is requested and the borrower holds 5 items, the system refuses it | `loan/service.py:88` | ask lab manager |

5. Compare code, documents and what people say. Each difference is a finding: `documented 7 days, code 10 days, staff say 14`.
6. Look for what is hidden: fixed numbers, status values nobody uses, special cases for one customer, catch-all error handling, fields that are always empty, manual database fixes.
7. Sort each observation: keep, change, drop, or ask. Only a person can say that a behaviour is a rule and not an accident.

Do not fix the code while you analyse it, because the picture changes under you. Never copy real personal data or secrets into the analysis.

## C. What breaks the rules

Go through the parts that fit the system. For each hit write a BR, or accept the risk in one line with an owner.

**Limits and quotas**
- Can someone get around it with a second account, another role, or a friend who books for them?
- Can someone cancel just before the penalty and book again?
- Can someone block a resource by ordering again and again without paying? Limit open or unpaid orders per person.
- Is the limit counted over several records? Two requests at the same moment can both pass the check. Mark this for design.

**Time**
- Each time window has one starting point, used everywhere. State time zone, the exact edge, and what "end of day" means.
- What if it expires while someone is in the middle of it?
- A rule applied by a nightly job must also hold before the job runs.

**Automatic actions and actions by one side alone** (auto-confirm, auto-close, cancel, rate)
- How can a dishonest person use it? How is an honest but late person hurt?
- Typical answers: a dispute state that stops the timer, a grace period, hiding ratings until both have rated, a minimum count before an average is shown.

**Two parties who must meet or agree**
- Record which side did not come, and never punish the one who waited.
- Penalties apply only to causes the person controls. A session closed early by the provider does not count against the visitor.

**Real things and people's mistakes**
- States must follow the physical world: a returned item is not available until it has been checked.
- Every state that a person can set by mistake has a staff correction, and the correction is recorded.
- What happens when a device (gate, scanner) is offline? Decide the safe direction.

**Money**
- How is a discount divided over the lines, and where does the rounding remainder go? Without this, partial refunds cannot be calculated.
- Who gets the money back, by which way, after which event? Is a return needed first?
- What happens if the payment succeeds but the order fails, and if the same payment message arrives twice?
- Which data cannot be rebuilt later (division per line, reason, approver)? Record it from the first release.

**Points, credit, gift cards**
- Refund of an order paid partly with points: what comes back as points, what as money, and what if those points have expired?
- Monthly balance: opening + earned − used − expired ± corrections = closing. Finance also needs the open value by month of expiry.
- Manual corrections need a limit per person, and a second approver above an amount.
- A negative balance stays with the person after they delete the account and register again.

**Access and information**
- Codes that open something (booking code, cancel link) must not be guessable or shown to others.
- Error messages and different answers must not reveal that a person or account exists.
- Who can see the history, who can export, and who notices misuse?

**Reports**
- Can every promised report be calculated from data that is really recorded (who, when, why)?
