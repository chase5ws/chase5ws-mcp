# Before and after release

For changes that reach real users or live data. You prepare and check; the user gives the go for each release step.

## 1. Before

Skip lines that do not apply, but say which ones you skipped.

**Ready**
- [ ] Every must-have row in the `verify-done` list is checked.
- [ ] Someone other than the author looked at it (`code-review`; `secure-code` for login, input, secrets).
- [ ] No debug output, test accounts or unfinished parts that users could reach.

**Environment**
- [ ] Needed settings exist in the live environment (names compared; values not printed).
- [ ] Stored-data changes were tried on a copy with realistic size, and the time was measured.
- [ ] The old version of the program still works with the new data form, because both run for a moment during a release.
- [ ] A backup exists and restoring it was tried. An untested backup is a hope.

**Seeing problems**
- [ ] Errors, response time and one business number (orders, sign-ups) can be seen, and today's values are written down.
- [ ] A named person watches during the first hour.

**Way back**, written before the release:

```markdown
Undo when: <errors above ..., wrong data, ...>
How: <switch off the flag | deploy version X>
Data: <what happens to records written in between>
Takes: <minutes>
Who decides: <role>
```

- [ ] The way back was tried, or it is marked "not tried".

Avoid a release just before the people who could repair it go home.

## 2. Release in steps

The size of the steps follows the risk. A small internal tool: release, check, done. Many users or a risky change:

1. Test environment: full tests and the main flow.
2. Live but switched off: is everything else still healthy?
3. On for the team: about one day.
4. On for about 5 % of users: one or two days, compared with the others.
5. 25 %, 50 %, 100 %, with the same look each time.

Starting values for the decision; use the project's own limits if it has them:

| Measure | Go on | Wait and look | Go back |
|---|---|---|---|
| Error rate | within 10 % of before | up to twice as high | more than twice as high |
| Slowest 5 % of requests | within 20 % | 20-50 % slower | more than 50 % slower |
| Business number | same or better | down less than 5 % | down more than 5 % |

With few users, percentages jump by chance. Then look at each error instead.

Go back at once, without a discussion about numbers, for wrong or lost data, a security hole, or data shown to the wrong person. First go back, then look for the cause.

A switch (feature flag) needs an owner and an end date. Test both positions. Remove it about two weeks after everyone has the new version; old switches turn into bugs.

## 3. After

Within the first hour:

- [ ] The live address shows the **new** version (version number, build ID or a visible change), not a cached old one.
- [ ] The main flow works on the live system, with a test account and without real cost or messages to real people.
- [ ] No new kinds of errors; times and business number compared with the noted values.
- [ ] Scheduled jobs and messages that the change touches ran once.

Report local and live results separately:

```text
Local checks: passed (148 tests, main flow).
Live check: not done - I have no access. Next step: a person with access cancels one test booking.
```

"The deploy finished" describes the tool. "I cancelled a test booking on the live site at 14:05 and the slot was free" describes the product.
