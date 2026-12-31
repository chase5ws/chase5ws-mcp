# Writing and checking requirements

## Score each requirement

Give 0-3 on each point: 0 absent, 1 only implied, 2 clearly written, 3 written and linked to its source.

| Point | Question |
|---|---|
| Necessary | What breaks if it is removed? |
| Unambiguous | Would two readers build the same thing? |
| Singular | Is there only one behaviour? |
| Verifiable | Can you name the check (test, inspection, analysis, demonstration) and the pass condition? |

Any score below 2 means rewrite. "Singular" is never left at 2 with two behaviours inside: split it. Then look at the set as a whole: complete, consistent, possible within the constraints, and free of design choices. If every requirement scores 3 on everything, you were not really scoring. Show scores to the reader only where one is below 3.

## Words that need a number or a list

fast, easy, friendly, flexible, robust, secure, large, many, real-time, suitable, normal, usually, most, as needed, if possible, support, handle, manage, and so on, etc.

"Support PDF" → which action: open, create, sign? "Handle errors" → which error, which response? "Real-time" → within how many seconds, seen by whom?

## Common repairs

| Before | Problem | After |
|---|---|---|
| The system shall be easy to use. | No check | A new desk worker completes a loan without help within 2 minutes, in 9 of 10 trials. |
| Users can add and delete items. | Two behaviours, unclear actor | FR-11 add, FR-12 delete, each with the role. Can an item on loan be deleted? |
| The system shall store data in PostgreSQL. | Design choice | Remove it, or CON with the source if it is really imposed. |
| The system shall send a reminder when an item is late. | When, how often, by what channel? | When a loan passes its due date, the system shall send the borrower one reminder within 1 hour. |
| The system shall not lose data. | Not testable | After a server failure, at most 5 minutes of recorded loans are lost (restore drill). |

## Acceptance criteria

- One behaviour, one starting situation, one trigger, one visible result.
- Use real values: "an item due yesterday", not "invalid data".
- Test the edges: exactly at the limit, one below, one above; the last second before a deadline; the rounding case; empty; the same request twice; two people at once.
- Say what must **not** happen when that matters: "and no fee is charged".
- No screen parts, class names, tables or routes, unless the requirement is about that interface.
- Classes to cover for each deep use case: normal, alternative, exception, recovery after failure, not allowed.
- Use a table of examples when only the values differ.

## Quality requirements: walk the nine areas

These are the product quality areas of ISO/IEC 25010 (2023 edition). For a whole system give each area at least one NFR, or one line that says why it does not matter here. For a small job pick the two or three that could make the product fail. The numbers below show the form only; they are not recommendations.

| Area | Ask | Form of a requirement |
|---|---|---|
| Functional suitability | Which result must never be wrong? | Fee calculation equals the finance sheet for all 40 agreed cases |
| Performance efficiency | How many at once, how much data, how long may it take? | 95% ≤ 1 s with 50 users and 10,000 items |
| Compatibility | Which systems and formats must it work with? | Reads the card system's export, version 3, without manual change |
| Interaction capability | Who struggles: new, old, disabled, in a hurry, another language? | All tasks can be done with a keyboard; WCAG 2.2 level AA |
| Reliability | What may be down, when, how long, how much data may be lost? | 99.5% per month during opening hours; back within 4 h; at most 5 min of data lost |
| Security | Who must not see or change what? What must be provable later? | Every change to a loan keeps who, when, old and new value for 2 years |
| Maintainability | What will change every year? | The lab manager changes loan periods without a new release |
| Flexibility | Growth, other sites, moving away? | A second lab is added by configuration within 1 day |
| Safety | Can a person or property be harmed? | If the sensor gives no value, the door stays unlocked from the inside |

Ask separately about privacy: which personal data, for which purpose, who sees it, how long it is kept, and how a person gets it corrected or deleted. Legal duties go to the user as a question. Do not state law from memory.

### Offering levels

| Level | Means for the user | Costs |
|---|---|---|
| 99% per month | up to about 7 h down | one server, restart by hand |
| 99.9% | up to about 43 min down | spare server, monitoring, someone on call |
| 99.99% | up to about 4 min down | several sites, automatic switch-over |

Give the choice, a suggestion and the reason. Mark it "proposed" until the user confirms it.

## Consistency pass over the finished set

1. Every rule that a flow uses has its own ID, an FR that enforces it, and a test.
2. Every precondition ("the user is logged in") is made true by some requirement, or by a named outside system (CON).
3. Every value shown or sent comes from a field in the data dictionary.
4. Every search or choice an actor makes ("selects an item") has a requirement that provides the list.
5. Every error message appears in the use case and in the matching requirement with the same meaning. It does not reveal what the reader may not know ("this email is registered").
6. No two requirements give different numbers for the same thing. Search for each number.
7. A Must does not depend on a Should or a Could.
8. The feature in the system's name is among the deep use cases. If it was cut, rename the system.
