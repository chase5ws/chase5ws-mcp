---
name: systems-analysis
description: >-
  Systems analysis (SA) of a business problem or a whole system: goals with measures, actors, current process,
  scope, business rules, use cases, testable requirements, domain model, states, conflicts, priority and
  traceability. Use when asked to "analyse this system", "write the requirements for our clinic / shop / office",
  "work out the use cases / rules", when given notes from several people, or when departments want different things. Not for agreeing one feature in chat
  (`requirements-spec`), system shape and APIs (`architecture`), classes (`oop-design`), or producing and checking
  the finished document (`tech-doc`).
  （系統分析、需求分析、使用案例、業務規則、流程分析、利害關係人、非功能需求、領域模型、SA）
---

# systems-analysis

Goal: find out what the business really needs, and write it so that a designer can design it, a tester can test it, and the person who asked can say "yes, that is my problem". Analysis says **what must be true and why**. It does not choose tables, classes, frameworks or screens.

## Scale it

| Request | What to do |
|---|---|
| One rule or one calculation is unclear | One decision table (step 5) plus the open questions. Nothing else. |
| One process, up to 3 use cases | Steps 1-7 short, about 2-3 pages. Models only where the table in step 8 says so. |
| Whole system, or several departments | All steps. List every use case, take at most 7 to full depth, give the rest one line each. |
| Existing system with little or no documentation | Recover today's behaviour first: load `references/discovery.md`. |
| A formal document file is wanted | Do the analysis here, then `tech-doc` for the document. |

The limit of 7 deep use cases exists because analyses that go deep on everything become too long to review, and the errors hide in the length.

## Ground rules

- **Mark where each statement comes from**: *stated* (a person or document said it), *observed* (seen in code, data or work), *assumed* (your guess). Never present an assumed rule, number or stakeholder as a fact.
- **Code shows what the system does, not what the business wants.** Prices, retention periods, legal duties, targets and priorities come from a person or an official document. A rule found only in code is *observed*, and it stays an open question whether it is intended.
- **One name per concept.** Start the glossary on day one: term, meaning, names to avoid. Two departments using one word for two things is a finding, not a detail.
- **IDs never change and are never reused**: `G` goal, `BR` business rule, `UC` use case, `FR` functional requirement, `NFR` quality requirement, `CON` constraint, `TC` test, `A` assumption, `Q` open question, `CF` conflict. `FR-07` stays FR-07 after FR-06 is deleted.

### Asking or assuming

Read what you were given first. Then ask at most 5 questions in one message, ordered by how much the answer changes the result. Give each question a suggested answer, so the user can simply say "yes to all". Ask only when a wrong guess would change scope, a rule, money, personal data or law.

If the user cannot answer, or gave only a topic (course work, early idea), continue: choose a sensible rule, number it `A-xx`, and list it for confirmation. A question that blocks a core path (refund, cancellation) also gets a default marked "proposed, to confirm", so the analysis is complete and not a list of holes.

## Steps

### 1. Problem and goals

1. Write the problem in one sentence: who has it, what goes wrong, how often, what it costs. No solution in it. "We need an app" is a solution; ask what happens today without it.
2. Separate symptom from cause. Ask "why" until the answer is something the organisation can change. Mark causes without evidence as *assumed*.
3. Write 1-4 goals. Each needs a measure, a baseline, a target, a date and a data source. Unknown baseline: write "unknown", and add "measure it for 2 weeks" as an action. Do not invent it.
4. Test each measure: **can it fail while the system works as designed?** A ratio that one of your own rules guarantees measures nothing. Add a guard measure when a goal can be reached in a harmful way (faster handling, but more errors).

### 2. Stakeholders and actors

- **Stakeholder**: anyone with an interest, including people who never touch the system (auditor, legal, the patient). Record what they want, what they fear, and what they can decide.
- **Actor**: a role, device, timer or outside system that interacts with the system. Roles, not job titles or names; one person can play two roles.
- Look for the ones that are usually forgotten: support staff, administrator, the person who corrects mistakes, finance, the scheduler, and the person harmed when it goes wrong.
- Name one **decision owner** per area. Without one, conflicts in step 9 cannot be closed.

### 3. Current process and pain

Walk one real case from trigger to end, then ask about the last time it went wrong. For each step record who, input, output, tool, time, waiting time, and what goes wrong. People describe the official process; the spreadsheet, the paper note and the phone call are where the real one lives.

Draw the future process only after this, and list each difference: what changes, which goal it serves, who must work differently. A difference that serves no goal is dropped.

### 4. Scope and context

Draw one context diagram: the system as a single box in the middle, and only the people and systems that touch it directly. Label each arrow with the data or request that moves. Then write three lists: **in**, **out** (tempting things that are not included, each with a reason), and **later**. For each outside system note who owns it and what happens when it is down.

### 5. Business rules

A rule is true whether or not there is software ("a member may borrow at most 5 items"). Write each one once, with its source and owner, and let use cases point to its ID. A rule written in three places will soon have three versions.

Use a **decision table** as soon as two or more conditions act together:

1. List the conditions and all values of each. Multiply the counts: 2 × 3 × 2 = 12 combinations.
2. Write the rules; "–" means any value. Count the combinations each rule covers.
3. The covered counts must add up to the total, with no combination covered twice. A lower total means a gap, a higher one means an overlap. Both hide in prose and are obvious here.
4. For numbers and dates, write the exact edge: `≥ 18`, "before 24:00 on the due date, local time".

Then try to break each limit: who gets around it by changing role or timing, or by repeating? Load `references/discovery.md` for this list when the system has quotas, money, points, bookings, deadlines, or two parties who may disagree.

### 6. Use cases

One use case = one goal that one actor reaches in one sitting ("Borrow an item"). "Log in" is a step, not a goal. "Manage items" is several use cases.

- **Main flow**: 3-9 steps, actor and system in turn, in the user's words. No buttons, HTTP codes or tables.
- **Alternative flow**: a different way to still succeed. **Exception flow**: the goal fails. Number both from the step they leave (`3a`, `3b`), and say where the flow returns or how it ends.
- For every step ask: what if the input is wrong, nothing is found, it is not allowed, somebody else was first, the outside system does not answer, the actor stops here, the same request comes twice?
- **On success** says what is true afterwards. **Always true** says what holds even after failure ("no item is marked as lent without a borrower").
- `include` = always runs. `extend` = runs only under a named condition. A separate later request is its own use case.

User stories are fine for a backlog, but keep the flows, because a story card has no place for exceptions. Check that a story is independent, negotiable, valuable, possible to estimate, small and testable.

### 7. Requirements

Classify first: behaviour → FR, measurable quality → NFR, imposed from outside (law, contract, fixed technology) → CON with its source, standing policy → BR, wished result → goal.

Write each FR as one sentence with one response, using these patterns:

| Situation | Pattern |
|---|---|
| Always | The *system* shall *response*. |
| Event | When *event*, the system shall *response*. |
| During a state | While *state*, the system shall *response*. |
| Unwanted case | If *problem*, then the system shall *response*. |
| Optional part | Where *feature is included*, the system shall *response*. |

Combine them in the order While, When, response. Two behaviours in one sentence become two IDs. Each FR gets its own acceptance criteria: Given / When / Then, one behaviour each, with failure paths as separate criteria. Test for wording: if a new screen layout would force you to rewrite the criterion, it describes the screen and not the behaviour.

Each NFR has a measure, a threshold, a condition and a way to check: "95% of item searches answer within 1 s with 50 users at once, checked by a load test". Offer the user 2-3 levels with their consequences; do not set the number silently.

Load `references/requirements.md` before writing more than about 10 requirements, or any NFR: it has the quality score, the vague-word list, the nine quality areas with example measures, and the acceptance criteria rules.

### 8. Models: draw only what answers a question

| Question | Model | Worth it when | Skip when |
|---|---|---|---|
| What touches the system? | Context diagram | Any whole system | One rule or one screen |
| Who can do what? | Use case diagram | 3+ actors, or course work | A table says it better |
| How does work move between people? | Activity diagram with lanes | 2+ roles, or 3+ branches | A straight list of steps |
| Where does data come from and go? | Data-flow diagram | Many parties or stores, personal data, migration | You need order or timing: a DFD shows neither |
| What do the words mean together? | Domain model | 3+ linked concepts | One simple form |
| How does one thing live and end? | State model | 3+ states, or a rule depends on status | Only on / off |
| What happens over the whole business? | Event timeline | Nobody knows the full story | The process is already clear |

At most 9 elements per diagram; split by actor or area when there are more. Order of calls between components is design: leave it to `architecture` and `oop-design`.

- **Domain model**: business concepts, attributes, links with numbers on both ends. No methods, keys or tables. Every noun in a rule or use case is in it, or is left out on purpose.
- **Data dictionary**: per field the meaning, format, allowed values, required or not, who creates it, whether it is personal data, and how long it is kept.
- **State model**: each arrow is `event [condition] / effect`, and each event is a use case, a timer or an outside message. Every non-final state needs a way out, including timeout and staff correction. Then fill a state × event table. Each empty cell is a question nobody has asked yet.

Shapes to copy, with Mermaid: load `references/templates.md` when you write the output.

### 9. Conflicts

Do not smooth a conflict over, and do not pick the louder side.

1. Write both statements as they were said, with who said them.
2. Find the kind: different words, different facts, different goals, or a real clash over a limited thing. Words and facts are solved by checking; only the last two need a decision.
3. Ask each side what goes wrong without it. The need behind the demand is often compatible.
4. Build options in this order: one solution that meets both needs; different rule per case (role, amount, unit); one first and the other later; a real trade-off.
5. Compare the options against the goals and constraints. Law and contract are not traded. Recommend one, and say who loses what.
6. The decision owner decides. Record it as `CF-xx` with reason and date. Until then the affected requirements are marked "blocked by CF-xx".

### 10. Priority

Rank against a named release: Must, Should, Could, Not this time. Ask of every Must: "If this is missing on release day, do we stop the release?" If there is a workaround, even an ugly one, it is not a Must. A Must never depends on a Should. When Must takes more than about 60% of the effort, the priorities have not been set yet and there is no room for surprises.

### 11. Trace and check

Build one table: goal → use case → requirement → test, with BR and NFR included. Read it both ways:

- Forward: a goal with no requirement will not be reached. A requirement or rule with no test cannot be accepted.
- Backward: a requirement with no goal, rule or constraint behind it is a candidate to cut. Ask who wanted it.
- Count per behaviour: an FR that names four operations needs four tests.

Write `(none)` in empty cells, so a gap can be seen.

### 12. Hand over to design

Give the designer: scope and context, rules, deep use cases, NFRs with numbers, domain and state models, constraints, open questions with owner and date, and a short list of **what will hurt** (peak load, simultaneous use, outside systems, personal data, data migration). End with one status: *ready for design*, *needs an answer first* (which Q or CF), or *too uncertain, try a prototype* (of what). Next is `architecture` for the system shape, then `oop-design`.

## Worked example (one thread)

Request: "Our lab loses equipment, we need an app."

- **Problem**: lab staff cannot tell who has an item; the last count (*stated*) found 14 of 220 missing.
- **G-01**: missing items per yearly count from 14 to at most 3, at the next count. Guard: a loan takes no longer than 2 minutes at the desk.
- **BR-02** (owner: lab manager), 2 × 2 × 2 = 8 combinations:

| Rule | Borrower | Has overdue item | Item class | Result | Covers |
|---|---|---|---|---|---|
| R1 | – | yes | – | Refuse | 4 |
| R2 | student | no | normal | 7 days | 1 |
| R3 | student | no | high value | 1 day, manager approves | 1 |
| R4 | staff | no | – | 14 days | 2 |

  4 + 1 + 1 + 2 = 8: no gap, no overlap.
- **UC-01 Borrow an item**, `3a`: the borrower has an overdue item → the system names the item and its due date → the use case ends, nothing is lent.
- **FR-04**: If the borrower has an overdue item, then the system shall refuse the loan and show that item. (UC-01/3a, BR-02 R1)
- **TC-04**: Given a student with an item due yesterday, when the student asks for another item, then the loan is refused and the overdue item is shown.
- **Q-01** (lab manager): does an item due today count as overdue? Proposed: no, from tomorrow 00:00.

## Before saying done

- [ ] The problem sentence contains no solution, and each goal has a measure, a baseline (or "unknown"), a target and a date.
- [ ] Every rule, number and stakeholder is stated, observed or assumed, and each assumption is on the list to confirm.
- [ ] The "out" list exists. All use cases are listed; at most 7 are deep.
- [ ] Each decision table adds up to its number of combinations.
- [ ] Each deep use case has exceptions, and each exception says how it ends.
- [ ] Each FR has one behaviour and its own criterion; each NFR has number, condition and check method.
- [ ] No state without an exit; no empty cell in the state × event table.
- [ ] The trace table was read in both directions, and gaps are shown as `(none)`.
- [ ] Every ID you refer to exists, and every count in the text was recounted from its table.
- [ ] Open questions have an owner, and the hand-over status is written.
