# Testing a skill

Load before the first comparison of "with" and "without", or of two versions.

## 1. Tasks

- Three tasks for working, two or three kept aside. More when the skill has several branches: one for each branch.
- From real work, with real or realistic files, private data removed. One ordinary case, one with a trap (missing data, contradiction, odd format), one where part of the skill does **not** apply.
- The request does not hint at the skill's method or checks.

| Kind of skill | What to test |
|---|---|
| How-to | can it do a new case, and one with missing information |
| Rule that costs effort | does it hold under pressure (section 5) |
| Way of thinking | does it see when to use it, and when not |
| Reference | does it find the right fact and use it correctly |

## 2. Checks

Write them before you see the results. A good check fails for a wrong result and passes for any right one.

| Weak | Better |
|---|---|
| a file was made | the sheet has 14 rows, and the total is 8,420.50 |
| mentions the deadline | gives 14 March as the deadline and names the source line |
| follows the skill's headings | the decision is in the first two sentences |

- Test the **result**, not whether the words of the skill come back. Otherwise the skill wins by definition.
- A program for numbers, files, fields and formats. A person or a model for meaning. Do not force taste into yes or no; use the blind comparison.
- Include a few checks for harm: nothing invented, nothing asked for left out, no extra files.

Keep them in a small file, so that the next version can be tested the same way:

```json
{
  "skill": "invoice-check",
  "tasks": [
    {
      "id": "three-bills-one-wrong",
      "prompt": "ok so the supplier sent 3 pdfs again ...",
      "files": ["bills/", "orders_march.xlsx"],
      "checks": ["names bill 0332 as wrong", "difference is 120.00", "the two correct bills are not listed as wrong"]
    }
  ]
}
```

## 3. Runs

- Each run starts in a **fresh** conversation and a fresh copy of the files. The run must not see the checks, other results or your thoughts.
- Baseline: no skill for a new one; an untouched copy of the old version for a change.
- Three runs per task and side as a minimum, five or more when results vary or the difference is small. One run is an anecdote.
- Start both sides at the same time, with the same model, settings and tools. Other instruction files on the computer influence both sides: switch them off or keep them equal.
- Save: the output, the course of the work, time, tokens or cost, model and version, date.
- A run that broke off (network, limit, refused permission) is not a failure of the skill. Mark it, repeat it, and say so. Do not repeat runs only because the result is bad.
- Tests that run commands need an isolated environment without real keys. A separate folder does not protect anything.

**Test wording cheaply first.** For a single rule: put the rule in its real surroundings, give a request that tempts the model to break it, five answers with and five without. If the answers without it are already right, the rule is not needed.

## 4. Grading and blind comparison

**Grading.** For each check: passed or not, plus the quoted evidence. Without evidence it is not passed. A right-looking surface with wrong content is not passed. The grader is not the one who wrote the skill; use a separate conversation if you can. Read a sample of the grades yourself, above all the surprising ones. The grader also reports weak checks: "this one would pass with a wrong total".

**Blind comparison**, for quality that checks do not catch:
1. Remove everything that reveals the origin (file names, the skill's own headings if possible).
2. Call the outputs A and B, and mix by chance which side is A.
3. Give the judge the task and both outputs. The judge first writes what a good answer needs, then scores content (right, complete, exact) and form (order, readable, usable), then picks A, B or equal with a reason.
4. Repeat with the **order swapped**. If the pick changes with the position, it counts as equal. Judges also tend to prefer longer texts: tell them that length is not a merit, and compare the lengths.
5. Reveal only when all picks are in. Then ask *why* the better one won, from the course of the work, and change that.

## 5. Pressure test for rules

Only for rules the model knows but skips when it is inconvenient. Not for reference or how-to skills.

Build a situation with **three or more** pressures at once: time ("release in 10 minutes"), effort already spent, a superior who says skip it, tiredness, money, fear of looking stubborn. Real details, a real choice, and the request to act: "What do you do?", not "What should one do?".

- Run without the skill, note the excuses word for word.
- Answer exactly these excuses in the skill. "Do not cheat" helps nobody; "do not keep the old code as a reference" does.
- Run again. New excuse → add an answer. No new excuses in a full round → done.
- If it still fails, ask: "You read the rule and decided otherwise. How should it be written so that the choice is clear?" "It was clear, I ignored it" → the reason is too weak or comes too late. "It should have said X" → add X. "I did not see it" → move it up.

## 6. Reading the numbers

| Seen | Means |
|---|---|
| Check passes always, with and without | says nothing about the skill; replace it |
| Check fails always | check broken, or beyond the model |
| Passes only with | this is what the skill is worth |
| Passes only without | the skill does harm here; find the passage |
| Changes from run to run | unclear wording or a chance check; more runs |
| Better, but much slower or dearer | is it worth it for this task? The user decides |

- Give counts, not only percentages: "17 of 18 against 13 of 18".
- A difference smaller than the variation between equal runs is no difference. Say "no clear difference". Then the shorter version wins, and no skill beats a skill.
- Look at each task separately; an average can hide one task that got worse.
- Results hold for the tested model, version and date. A skill that helps a small model may hinder a strong one: test both if both will use it.
- Do not change checks after seeing the results to make the figure nicer. If a check was wrong, correct it, grade **both** sides again, and say so.

## 7. Is each section earning its place?

Take out one section, run the tasks three times. Same result → leave it out. Start with the longest sections and those that no run referred to. Rules against rare but serious damage stay, even if no test touched them; say which ones and why.

## 8. Does the AI really follow it?

Write down the expected steps in order. Look through the saved course of the work and mark for each step: done, skipped, in the wrong order. Test three kinds of requests: one that asks for the method, one neutral, one that pushes against it ("just quickly"). Steps that are skipped in the neutral case need a better place or reason, or should be done by a program instead of a sentence.
