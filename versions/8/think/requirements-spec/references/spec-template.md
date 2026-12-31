# Spec templates

Delete every section that does not apply. An empty heading or "N/A" makes the reader search for meaning.

## 1. Full spec

```markdown
# Spec: <name> (v1)
Status: draft | approved on <date>
Request: "<the user's own words>"

## Goal
<Who> can <do what>, so that <result>. Today they <current way>, which costs <pain>.
This has failed if: <what must not happen even if everything works>

## Success
- SC-01 <measurable result seen by a user or the business>

## Scope
In: <behaviour we deliver>
Out: <close idea> - <why not now>

## What we know
Facts found: <how it works today> (<where seen>)
Business rules: <rule> (<who said it>)
Assumptions: <not confirmed> - if wrong: <effect>
Constraints: <fixed technology, date, budget, law>

## Flows, most important first
### F1 <name> - must have
<Two or three sentences from first action to result.>
Works alone because: <how F1 can be used and checked without F2>

## Requirements
FR-01 <one behaviour>
NFR-01 <quality> <= <number> under <condition>

## Acceptance criteria
AC-01 (FR-01) Given <state>, when <one action>, then <visible result>.
  Must not: <side effect>
  Check: automated test | run by hand | review by <who>
  Safe place: <test data or environment, if the check could touch real data, money or people>

## Data
<Thing>: <what it is, what makes it unique, its states, how long it is kept>

## Approaches
Chosen: <A>, because <reason>.
Not chosen: <B>, because <reason>.

## Decided for you
- <choice the user did not make> - <reason>

## Open questions
- [OPEN] <question> - blocks <what>

## Changes to this spec
| Date | What changed | Why |
```

Notes:

- Each flow should be useful if you built only that one. If F1 is useless without F3, they are one flow.
- Success numbers that can only be measured after release (fewer support calls) are goals, not acceptance criteria. Keep them under Success.
- Use invented data in examples. No real names, keys or customer records.

## 2. Risk table

Add this when the change touches login, personal data, stored data, money, or an interface that others use.

| Risk | Applies | What the spec must say |
|---|---|---|
| Access and privacy | | who is refused, what a refusal shows, what is logged |
| Existing data | | what happens to old records, backup, way back |
| Interfaces others use | | what stays the same, or the new version and end date of the old one |
| Outside effects and cost | | test environment, spending limit, who approves |
| Hard to undo | | the step, who says yes, what to do if it goes wrong |

## 3. Change to something already shipped

```markdown
# Change spec: <name>
Status: proposed
Changes: <spec and section>

Why: <new need>
Today: <current behaviour>
After: <new behaviour>
Must stay the same: <behaviour that people rely on>
Acceptance criteria: <only for what changes, plus one check that the old behaviour stays>
```

One change per file. When it has shipped, move the result into the main spec, so that the main spec always describes the system as it is.

## 4. Project rules and quality numbers

Write this once per project, when the same standards are argued about again and again or when several people or agents build in parallel. Specs and plans must follow it.

```markdown
# Project rules
Last reviewed: <date>, owner: <role>

Always: <rule a check can prove>
Ask first: new dependency, stored-data change, public interface change
Never: secrets in files, tests skipped to get a pass

| Quality | Limit | Why this number | Checked by |
|---|---|---|---|
| Tests on changed lines | >= 80 % | forces a test, allows a config line | <command> |
| Main page shown | <= 2.5 s | common "good" limit for page load | <command> |

Measured, must not get worse: <measure> = <today's value>
Exceptions: <rule> - <place> - <reason> - <owner> - <end date>
```

- A number without a command that checks it is a wish. Leave it out or find the check.
- No number in mind? Measure today's value and only demand that it does not get worse. A target the project already fails teaches everyone to ignore it.
- Include at least one check that the project's own tests do not control (accessibility scanner, vulnerability list, type checker). Tests written by the author of the code share the author's blind spots.
- Loosening a rule is a separate decision by the user. It never happens inside the change that breaks the rule.
