# Gap scan

Three tools: find what is missing, widen a vague idea, and test the wording of requirements.

## A. Find what is missing

Go through the areas and mark each one clear, partly clear or missing. Do this for yourself; do not send the list to the user. A gap becomes a question only if its answer changes what is built or how it is checked. Rank gaps by (damage if wrong) x (how unsure you are) and ask from the top.

| Area | Ask yourself |
|---|---|
| Purpose | Who has the problem, how often, what do they do today? What would make this a failure even if it works? |
| Roles | Who may see, create, change, delete? Which roles differ? What does a stranger get? |
| Data | What are the things, what makes one unique, which states can it be in, who owns it, how much of it is there? |
| Life of the data | How long is it kept? What happens on delete? What happens to records that already exist? |
| Main flow | Can I tell the story from first click to result with no hole? |
| Screen states | Empty, loading, error, too much, no permission |
| Failure | What if a step fails halfway, a service is down, the user retries? |
| Same moment | Two people change one thing; one person clicks twice |
| Limits | Largest, smallest, exactly at the limit, zero, over the limit |
| Outside systems | What do we depend on, what do we send, what if the format changes? |
| Compatibility | Who uses the current behaviour, file format or interface and would break? |
| Quality | How fast, for how many, how available, on which devices, for which disabilities? |
| Security, privacy, law | What is sensitive, who could misuse it, which rule applies? |
| Money | Who pays, when, what about refunds and rounding? |
| Operation | How will someone notice that it broke? Who fixes data by hand? |
| Change-over | How do users move from old to new? Can we go back? |
| Words | Does each thing have one name? |

Usually safe to choose yourself, but say it: error text style, sorting, page size, date format, the pattern the project already uses for the same thing.

Never safe to choose silently: who may see personal data, what is deleted, what costs money, what is sent to other people, what a law or contract requires.

## B. Widen a vague idea

Use this when the user has a direction but not a thing ("something to help my students"). Skip it when they already know what they want.

1. Turn the wish into one line: "How might we help <who> to <result> even though <obstacle>?"
2. Make sure you know who it is for and what success looks like. Do not generate ideas before that.
3. Produce five to eight different versions, each with a reason to exist. Pick the angles that fit:
   - ten times simpler: what if it were a list, a message or a form?
   - the opposite: remove the step instead of improving it;
   - another user: the helper, the manager, the first-time visitor;
   - no limits: what would we do with unlimited time, and which small part of that gives most of the value?
   - expert view: what would someone with 20 years in this field find obvious?
4. After the user reacts, group what they liked into two or three directions.
5. Test each direction honestly:
   - Value: does it remove a real pain or is it only nice to have? What do people use now, and why would they switch?
   - Cost: what is the hardest part?
   - Bets: what must be true that nobody has checked? What could kill it?
6. Recommend one direction with the smallest version that tests the riskiest bet, and list what you are leaving out and why.

Say it clearly when an idea is weak, and give the reason. Agreement is cheap here and expensive later. To rank a list of finished ideas, use `decision-help`.

## C. Test the wording

These questions test the text of the spec, not the product. "Is the empty list described?" is right here; "Does the empty list show?" belongs to `verify-done`.

- Complete: is there a rule for each role, each state and each failure of the main flow?
- Clear: could two builders read this sentence and build different things?
- Consistent: do the same rule, name and number appear the same way everywhere?
- Measurable: could someone say pass or fail without asking the author?
- Single: does the sentence hold one behaviour? Split it at "and".
- Free of construction: would it still be true if we changed the framework?
- Traceable: does it have an ID, and does each criterion name it?

Weak and repaired:

| Weak | Repaired |
|---|---|
| The export works correctly and is secure. | Given a signed-in user with a filter set, when they press Export, then a CSV with only the filtered rows and the columns id, name, date is downloaded. Must not: contain rows of other customers. |
| Make the dashboard faster. | With 5,000 orders on a mid-range phone over 4G, the first numbers appear within 2.5 s. (Confirm this target with the user.) |
| Free users get 100 exports a month (seen in code). | Assumption to confirm: the limit of 100 in the code is still the wanted business rule. |
| Invalid input is handled. | Given an end date before the start date, when I save, then the field shows "End must be after start" and nothing is saved. |

## D. Review a spec that already exists

If the user brings a spec, do not start again. Report in this order: contradictions, missing scope limits, risky assumptions, criteria that cannot be checked, missing cases. For each, quote the line and give the replacement text. If it claims that parts are finished, treat that as a claim until you see proof.
