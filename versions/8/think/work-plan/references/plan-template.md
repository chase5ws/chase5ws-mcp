# Plan file template

Use this for work that lasts longer than one session or that others will carry out. Put it where the project keeps plans; otherwise ask for a place. Leave out sections that do not apply.

```markdown
# Plan: <name>
Spec: <file or link>
Goal: <one sentence>
Approach: <two or three sentences: the chosen way and why>
Status: draft | approved on <date> | running | finished

## Rules for every task
- <exact values copied from the spec: versions, limits, names, texts>
- Commands: build `<...>`, test `<...>`, check `<...>`
- Allowed: <commits? new packages? network?>
- Not allowed without a yes: <...>

## Files
| File | Responsible for | New or changed | Tasks |

## Order
<the arrow diagram, with checkpoints>

## Tasks
### [ ] T01 <what can be done or tried afterwards>
Covers: / Needs: / Files: / Uses: / Gives: / Do: / Proof: / Not here: / Way back:

### [ ] CHECK A after T03
- [ ] all tests and the build pass
- [ ] <main flow> works from start to end
- [ ] waits for the user: yes | no

## Cases the spec does not name
| Input or failure | What a sensible user expects | Test in task |

## Risks
| Risk | How we notice | What we do |

## Open decisions
- <question> - needed before T<n> - my default: <...>

## Progress log
| Task | Result | Proof (command -> last line) | Decisions |

## Noticed, not touched
- <place>: <problem>
```

## Worked example

Spec: a member can cancel their own booking up to 2 hours before the start; the slot is free at once. T03 (button) and T04 (free the slot) are left out here to keep the example short; a real plan contains every task.

```markdown
# Plan: member cancels a booking
Goal: members free a room without calling the desk.
Approach: one rule function used by the page and the endpoint, so both always agree.

## Rules for every task
- Limit: exactly 2 hours is still allowed; 1 h 59 min is refused.
- Text: "Too late to cancel online"
- Commands: test `npm test`, build `npm run build`
- Not allowed without a yes: changing the nightly job, commits

## Order
T01 ──► T02 ──► T03 ──► [CHECK A]
T01 ──► T04 (parallel with T02) ──► [CHECK A]

### [ ] T01 The cancel rule exists
Covers: AC-01, AC-02
Needs: nothing
Files: new src/bookings/cancel-rule.ts; test tests/cancel-rule.test.ts
Gives: `canCancel(booking: Booking, now: Date): boolean`
Do: compare start minus now with 120 minutes, in UTC
Proof: `npm test -- cancel-rule` -> 3 tests pass (120 min yes, 119 min no, already started no)

### [ ] T02 The endpoint cancels only my own booking
Covers: AC-03
Needs: T01
Files: change src/bookings/routes.ts; test tests/cancel-route.test.ts
Uses: `canCancel(booking, now)`
Gives: `POST /bookings/:id/cancel` -> 200 booking | 404 | 409 "too_late"
Do: another member's booking answers 404, the same as an unknown ID
Proof: `npm test -- cancel-route` -> 4 tests pass (own, other member, unknown, too late)

## Cases the spec does not name
| Input or failure | What a sensible user expects | Test in task |
| Cancel pressed twice | the second press changes nothing, no error page | T02 |
| Page open since yesterday | the server decides with its own clock | T02 |

### [ ] CHECK A after T04
- [ ] all tests and the build pass
- [ ] a member cancels and a second member books the slot
- [ ] waits for the user: yes

## Progress log
| Task | Result | Proof | Decisions |
| T01 | done | `npm test -- cancel-rule` -> 3 passed | compare in UTC; costs nothing if wrong |
```

Why this plan is good: each task can be rejected alone, the limit is stated as an exact boundary, the names in Uses and Gives match, and the two extra cases came from thinking about users, not from the spec.

## Changing stored data or replacing a live part

Use this order so that you can stop at every point:

1. Add the new form next to the old one. Nothing uses it yet.
2. Write to both.
3. Copy the old data in batches that can be repeated. Count and compare.
4. Read from the new form. Keep the old one.
5. Checkpoint: wait an agreed time, compare again.
6. Remove the old form. This is the step without a way back, so it needs the user's yes and a tested backup.

Never put steps 4 and 6 into the same task.
