---
name: skill-writer
description: >-
  Create, test and improve a skill (a SKILL.md that an AI loads for one kind of task), and show that it
  helps compared with no skill. Use when asked "make a skill for this", "turn this workflow into a
  skill", "my skill does not trigger" or "triggers on the wrong things", "is this skill any good",
  "compare two versions of a skill", or to clean up, shorten, merge or retire skills. Not for designing
  an agent, its tools or memory (agent-design) or for a one-off prompt
  (做 skill、寫技能、改 skill、技能測試、觸發詞、skill 沒觸發、整理 skill、盲測).
---

# skill-writer — write a skill that measurably helps

Goal: a short instruction file that makes an AI do one kind of task better than it does alone, that loads when it should, and stays quiet when it should not. A skill nobody tested is an opinion: it costs reading time in every use, and may even make a strong model worse.

## Scale it

| Task | Do |
|---|---|
| Fix a typo or an outdated fact | Edit, check the fact, done |
| Change a rule or a section | Step 5 on two or three tasks, old version against new |
| Description only (wrong triggering) | [references/triggering.md](references/triggering.md) |
| New skill | Steps 1 to 7 |
| Many skills to tidy | Step 8 |

The user says "just write it, no tests": write it, try it once yourself, and say it is untested.

## 1. Should this be a skill?

Yes, when the task comes back, the good way is not obvious, and the AI gets it wrong or uneven without help. No, when:
- it happens once → a prompt;
- it is true for one project only → that project's instruction file;
- a program can enforce it (format, forbidden import) → a check or script, which never forgets;
- a strong model already does it well → nothing. Step 3 finds out.

## 2. Capture the intent

Look at the conversation first: the steps taken, the tools used, and above all **what the user corrected**. Corrections are the knowledge the model lacks. Then ask only what is missing:

1. What should the AI be able to do afterwards?
2. When should it start? Collect the words the user really says, in their language.
3. What exactly comes out (file, format, parts, length)? Is there a good and a bad example?
4. What goes wrong today? What must never happen?
5. Which existing skill is close, and where is the line between them?
6. Where will it run: which AI, which tools, can it open extra files, can it run commands?

Say it back in three lines and let the user confirm before you write.

## 3. Baseline first: watch it fail

Take three realistic tasks, written like a user writes: with context, file names, a vague part, no hint about the expected method. Run each **without** the skill in a fresh conversation (a separate agent if you can start one), three times.

Write down word for word what goes wrong: skipped steps, wrong shape, missing parts, excuses. That list is the content of the skill. If nothing goes wrong, stop: tell the user the skill is not needed, or find harder tasks.

Keep two or three further tasks aside and do not look at them while writing. They show later whether the skill works in general or only on your examples.

## 4. Write it

**Choose the form by the failure.** The wrong form can make things worse.

| Failure without the skill | Form that works | Form that fails |
|---|---|---|
| Output has the wrong shape or is bloated | Say what the output **is**: its parts, in order, with a short example | List of "do not" |
| A needed part is missing | A slot in the template that must be filled | A reminder in the text |
| Right action depends on the case | A condition that can be seen: "if the file has a header row, …" | A rule plus "unless it matters" |
| Knows the rule, skips it under pressure | Clear rule, the reason, the excuses it used with answers, stop signs | "Prefer", "try to" |
| Does not know a fact, value or trap | The fact, with source and date | General advice |
| Writes the same helper program each time | Put the tested script in the skill | Describe the program in words |

**Rules for the text**
- **Give the reason.** A model that knows why handles the cases you did not think of. ALWAYS and NEVER in capitals are a sign that the reason is missing.
- **Write only what the model would not do by itself.** Test each paragraph: if it were gone, would the result change? No → delete.
- **Be specific.** "Total in the last row, bold, two decimals" and not "format it nicely". Real thresholds, not "large" or "many".
- **One default**, not five options. Name a second one only with the condition for it.
- **Do not fit it to the examples.** Fix the kind of mistake, not that single case.
- **Describe the ability, not one product's tool name**, unless the skill is about that product. Work-arounds for one model harm another.
- **Working order**: steps in the order they happen, with a stop condition for each loop and a clear end.
- One good, complete example is better than five fragments.
- Steps that spend, send, delete or publish ask the user first.
- Nothing hidden: the skill does what its description says. No secrets, no private paths or names.

**Layers.** Each layer is loaded only when needed, so put things as deep as possible:

| Layer | Read | Contains | Size |
|---|---|---|---|
| Name and description | always, by every conversation | when to use it | description up to 1,024 characters by the open format; aim for 300–700 |
| `SKILL.md` | when it triggers | goal, steps, decisions, final checklist | 90–220 lines; 500 at the very most |
| `references/*.md` | when a step says so | long tables, variants, rare cases | one topic each, contents list if long |
| `scripts/`, `assets/` | run or copied | tested programs, templates | no loading cost |

- In `SKILL.md` write **when** to open each extra file: "Open `references/tax.md` when the invoice crosses a border". A bare link is either ignored or always opened. Link only from `SKILL.md`, not from one reference to the next.
- What is needed in every run stays in `SKILL.md`. Rules hidden in a reference are often not read.
- One skill, one job. If the description needs "and also", make two.

**Shape that works for most skills**: goal in one or two sentences → small task versus large task → steps → output example → checklist that can be checked.

**Frontmatter**

```
---
name: invoice-check
description: >-
  Check supplier invoices against orders and list differences. Use when the user has invoices or
  receipts to verify, says "does this bill match", "check these invoices", or sends a PDF bill with an
  order list. Not for writing invoices to customers.
---
```

`name`: lower-case letters, digits, single hyphens, up to 64 characters, equal to the folder name. The description says in a few words what it does, then when to use it and when not. **Do not put the steps there**: a model that sees a summary of the steps follows the summary and does not open the skill.

## 5. Test: with and without

Run the same tasks with the skill and with the baseline (no skill for a new one, the old version for a change), in fresh conversations, at least three times each. Same model, same tools, same files. Details, grading, blind comparison and how to read the numbers: open [references/testing.md](references/testing.md) before the first comparison.

In short:
1. Write four to eight checks per task that a wrong result would fail. Use a program where possible.
2. Run both sides, save outputs and, if possible, the full course of the work.
3. Grade with evidence. For questions of quality, compare two outputs blind.
4. **Read the course of the work, not only the result.** Was the skill opened? Which rule was ignored? Which one cost time and brought nothing?
5. Show the user the outputs side by side and ask what they think. Their judgment outranks your score.

No separate agent available? Use new conversations, or let the user run the prompts. Doing the task yourself, right after writing the skill, only finds gross errors, because you know what was meant. Say that this is what you did.

## 6. Improve

- Change **one** thing for each observed failure and run again.
- Rule ignored: usually buried, without a reason, or contradicted elsewhere. Move it up, explain it, or make it a slot in the template. Louder words rarely help.
- Runs with very different results: the wording allows several readings. Make it more exact before making it longer.
- Good result, but slow: remove steps that brought nothing.
- After each round try to **remove** something as well. Delete a section, run the tasks. Same result → leave it out.

Stop when the kept-aside tasks pass and the user is content, or when two rounds in a row bring nothing. Then run the kept-aside tasks **once** for the final figure.

## 7. Hand over

Show: the files, the numbers (with and without, number of runs, model, date), what is still weak, what was not tested. For example:

```
invoice-check, 3 tasks x 3 runs, one model, 2026-05-04
Checks passed: 41/54 without, 52/54 with. Kept-aside tasks: 15/18 without, 18/18 with.
Time: +20 s per task. Loads on 9 of 10 fitting requests, on 0 of 10 near misses.
Weak: scanned bills with poor quality. Not tested: other models, bills in Japanese.
```

Installing, publishing or replacing the version in use is the user's decision.

## 8. Look after a collection

Go through every skill, compare it with its neighbours, and give one verdict with a reason someone can act on.

| Verdict | When | The reason must say |
|---|---|---|
| Keep | clear gain, current | which failure it still prevents |
| Improve | useful but too long, vague or not loading | which section, what change |
| Update | facts, commands or interfaces are outdated | what changed, source |
| Merge | most of it is in another skill | the target, and which parts move |
| Retire | the model does it alone now, or something else covers it | the test result, and what covers it |

- Test again without the skill when a new model comes. Skills that were needed last year may be dead weight now.
- Two skills that load for the same request: draw the line in both descriptions, and test the requests in between.
- "No usage data" does not mean "not used".
- Archive rather than delete, only after the user agrees, and look for other files that mention the skill first. Keep the name when improving: others refer to it.

## Before saying done

- [ ] The failures without the skill are written down from real runs
- [ ] Every section answers an observed failure or a requirement from the user
- [ ] The description has the user's own words, a "not for" line, and no steps
- [ ] Same tasks were run with and without, at least three times, and the numbers are in the reply
- [ ] The kept-aside tasks were run once, at the end
- [ ] Fitting requests load it, near misses do not (or: "triggering not tested")
- [ ] Each extra file is mentioned in `SKILL.md` with the moment to open it, and exists
- [ ] No secrets, private paths, names or product-specific tool names that the reader may not have
- [ ] What was not tested is said openly
