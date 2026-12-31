---
name: requirements-spec
description: >-
  Turn a fuzzy wish into a short, agreed, testable spec before anything is built: look first, ask only what
  changes the result, name assumptions, offer 2-3 approaches, set scope and acceptance criteria. Use when the
  user says "I want an app that...", "improve this", "add a feature", "write a spec", "what should we build",
  or when who, why or "done" is missing. Not for choosing between known options (`decision-help`), splitting an
  agreed spec into tasks (`work-plan`), or a formal analysis document (`systems-analysis`, `tech-doc`).
  （需求、規格、釐清需求、我想做一個、功能規劃、驗收條件、範圍、先討論再做）
---

# requirements-spec

Goal: before anything is built, you and the user agree on what will be true when it is done, and how both of you will know. A wrong guess costs one message now and a rebuild later.

This skill ends with the user's yes to a written spec. Splitting the work is `work-plan`. Proving the result is `verify-done`.

## Scale it

| Request | What to do |
|---|---|
| Clear and small ("make the icon blue") | No spec. Do it and say what you did. |
| New single-file tool, missing details have obvious defaults | Build it. List the defaults you chose. |
| Whole change fits in one message | Show the exact change and why. That is the spec. Ask for a yes. |
| Small feature, one or two open points | Short spec: goal, in, out, assumptions, 3-7 acceptance criteria. One message if nothing is open. |
| Several flows, or it touches money, login, personal data, stored data, or an interface others use | Full process below, with the template. |
| Several products in one request | Capability map first (step 2), then one spec per part. |

If the work grows while you talk, say so and move up a row. If the user says "skip the questions, just build it", stop asking: state the important choices in one line each and build. That does not cover actions that are hard to undo; those still need their own yes.

If nobody can answer (scheduled run, batch job), do not invent answers to blocking questions. Write the draft, mark the blockers, and stop there.

## 1. Look before you ask

Read what the user pointed at, the code or material it touches, and earlier decisions. Continue until you can say how the relevant part works today and what the change would touch. Asking for something the project already answers costs trust.

Keep two lists apart, because mixing them is how invented rules get into a spec:

- **Facts found**: how the system behaves today, with the place you saw it.
- **Business rules**: prices, limits, legal duties, how long data is kept, who the users are, what comes first. Code shows what the system does, not what the business wants. These come from the user or an official document. Until then they are assumptions.

If you find something that changes the request (a conflict, a cheaper way, or proof that it cannot reach its purpose), say it in your first reply.

## 2. Check the size

Split first when the request names parts with their own users or data, or when one part could be dropped without rewriting the others. Propose a small map and get a yes on it before writing any spec:

| Part | Responsible for | Needs |
|---|---|---|
| accounts | sign-up, login, roles | - |
| booking | rooms, time slots, cancel | accounts |
| reports | usage per month | booking |

Dependencies go one way. If two parts need each other, they are one part.

## 3. First reply

Keep it under about 200 words:

1. The wish in your own words: what, for whom, why.
2. What you found that matters, in the user's vocabulary.
3. Your reading of the reason, if they did not give it: "I think this is for ...".
4. The one question whose answer changes the result most, or, if nothing is open, the short spec itself.

If the user did not ask for a discussion, add "If it were my call, I would ..." with what they would see and the rules that matter, so that one yes can settle everything.

## 4. Ask well

Ask only when the answer changes what gets built **and** neither the request nor the project gives it. Everything else is a default that you say aloud.

- **One question per message.** The next question usually depends on the last answer. Plan for three or fewer; five is the limit. After that, write the rest as assumptions.
- **Order by damage:** scope, then security and privacy, then what the user sees, then technical detail.
- **Reason unknown: ask openly**, with no sample answers, because options steer people. **Reason known and the choices can be named:** give 2-3 options, what each costs, and your pick.
- Write a full question in everyday words, plus one line on why it matters. A label such as "Retention policy?" is not a question.
- **Listen for borrowed answers**: "scalable", "modern", "like other apps do". Ask: "If you did not have to justify it to anyone, what would you want?"
- **"You decide":** for *how* it is built, decide and note it as your call. For *what* it does or for whom, offer two concrete versions with your pick. If they still leave it to you, decide and mark it "decided by me".

You can stop when you could predict the user's answers to your next three questions. If several rounds did not bring you closer, say so: something basic is missing, and more small questions will not find it.

Load `references/gap-scan.md` for a full spec, when the idea itself is still vague, or when you are not sure what you have missed. It has the list of gap areas, the idea-widening steps and the requirement tests.

## 5. Offer approaches

Once the goal is clear, show two or three real ways to do it. Drop weak ones; do not pad the list. For each: what it looks like in this project, what it costs, what it makes harder later. Recommend one and say what would change your mind. If only one way is sensible, say why the others fail.

If a small throwaway test would answer a question faster than talking, offer it. Label it throwaway. Keeping its code is a new decision.

## 6. Write the spec

Describe behaviour, not construction. Library and table names belong in the plan unless the user fixed them; then list them as constraints.

For each requirement:

- One behaviour, one ID (`FR-01`, `NFR-01`). Never renumber.
- At least one acceptance criterion: start state, one action, visible result, what must **not** happen, and how it will be checked.
- Vague words (fast, easy, secure, robust, "correctly") become a number or an observable fact, or are marked "judged by a person: <who>".

Cover the unhappy side where it applies: empty, invalid, not allowed, repeated, at the same moment, half failed, undone.

Mark each open point in the place where it matters: `[OPEN: does a late cancel cost money?]`. Allow at most three; settle the others with a stated default.

"Out of scope" is required. Half of all misunderstandings are silent disagreement about what is not being built. Good ideas that must wait go there with a reason.

Use `references/spec-template.md` for a full spec, a change to something already shipped, or project-wide rules and quality numbers.

## 7. Check the spec, then get the yes

Read it as a builder who cannot ask you anything. If you can start a separate agent, give it only the spec and ask: "Which questions must be answered before you could plan this, where a wrong guess would matter?" Sort what comes back:

- already answered in the talk: write it in;
- minor: decide it and mark it as your call;
- only the user can answer: ask these together, most important first. This is the one time to send several questions at once.

Then check consistency:

| Look for | Example |
|---|---|
| Two requirements that disagree | FR-02 deletes the record, FR-06 shows its history |
| One thing with two names | "member" and "customer" |
| Requirement without a criterion, or criterion without a requirement | - |
| Goal that no requirement serves | - |
| Conflict with a project rule | The rule wins; changing it is a separate decision |
| Leftover `[OPEN]`, TODO or vague word | - |

Show the user the spec, the choices you made for them, and what is still open. Ask for approval, then stop. Do not start planning or building in the same turn.

- A yes covers only what they have seen. "Sounds good" to an idea is not approval of a spec they have not read.
- If the answer is unclear, ask once: "Anything you would change?"
- Save it as a file only where the user or the project wants it.

## 8. Keep it true

- A new idea during building goes to "Out of scope, later". The scope changes only when the user decides to change it.
- If a criterion turns out to be impossible, do not drop it or work around it quietly. Mark it `[revised]`, give the reason, and show only what changed. Wait for a yes if it weakens safety, data or a promise to users.
- Once shipped, later changes get a small change spec (in the template), then the main spec is updated.

## Example

User: "Members should be able to cancel bookings."

> You want members to free a room themselves instead of calling the desk. Today only staff can cancel, on the staff page, and a cancelled slot stays blocked until the nightly job runs.
> **Question:** Until when may a member cancel? This decides whether we need a late-cancel rule. I would pick "until 2 hours before the start", because the desk still has time to give the room away.

After the answer, a short spec:

```markdown
# Spec: member cancels a booking (v1)
Goal: members free a room without calling the desk.
In: cancel own future booking; the slot opens at once.
Out: refunds (no paid rooms yet); cancelling a whole series (later, rare).
Facts found: staff cancel exists; a nightly job frees slots.
Assumptions: members are signed in; times use the building's time zone.
Decided by me: a cancelled booking stays in the history, marked "Cancelled".

FR-01 A member can cancel their own booking up to 2 hours before it starts.
FR-02 A cancelled slot can be booked again immediately.

AC-01 (FR-01) Given my booking starts in 2 h 00 min, when I cancel, then it shows "Cancelled".
  Must not: change any other booking. Check: automated test.
AC-02 (FR-01) Given it starts in 1 h 59 min, when I try, then I see "Too late to cancel online" and it stays.
  Check: automated test.
AC-03 (FR-01) Given another member's booking, when I send the cancel request directly, then it is refused.
  Must not: reveal whose booking it is. Check: request with a second test account.
AC-04 (FR-02) Given I cancelled, when another member opens the calendar, then the slot is free.
  Check: two browser sessions.

Open: none
```

## Before saying done

- [ ] Goal, user and reason each fit in one sentence, and the user has confirmed them.
- [ ] Facts, business rules and assumptions are separate; no business rule was guessed from code.
- [ ] In scope and out of scope are both filled.
- [ ] Every requirement has an ID and a criterion that two people would judge the same way.
- [ ] Refused, invalid and boundary cases are covered where they apply.
- [ ] No `[OPEN]`, TODO or unmeasured vague word is left, or each one is listed for the user.
- [ ] Approaches were shown with a pick, or the text says why there is only one.
- [ ] The user said yes to this text, and nothing was built before that.
