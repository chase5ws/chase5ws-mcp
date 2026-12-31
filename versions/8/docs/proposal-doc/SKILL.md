---
name: proposal-doc
description: >-
  Decides the content and order of a non-technical business document that must win a yes: business or event proposal,
  sponsorship or partner proposal, internal project plan, company event, government grant application (SBIR,
  community programmes). Covers the ask, reader benefit, budget, risks and a quality check, and reviews an existing
  proposal against the same structure. Use when the user wants to write or review one. Not for technical specs (use
  tech-doc), short messages (use clear-writing), investor business plans or advertising copy.
  (企劃書、提案、活動企劃、合作提案、贊助、補助計畫書、審查企劃書、SBIR)
---

# proposal-doc: business proposals and plans

Goal: the reader can say yes after page 1, and every number and promise in the document holds up. This skill decides what goes in and in what order; build the file as Word or slides afterwards. Investor business plans and advertising copy need a different structure.

## Scale it

- A one- or two-page proposal: sections 1, 3, 5 and 9 of the outline, then the quality check.
- A full proposal: every outline section that applies.
- A government grant application: the grant section below instead of the partner benefits in outline section 3. Load `references/zh-terms.md` first.
- A review of someone's proposal: go through the outline and the quality check, and report what is missing or does not hold up. Do not rewrite it unless asked.

For a document in Traditional Chinese, load `references/zh-terms.md` for the fixed section names, labels, building and grant terms, and the stock phrases to remove.

## 1. Before writing

- Settle who reads it and what you want them to decide (approve a budget, co-sponsor, supply goods). Write that ask in one sentence; everything else supports it.
- Separate the facts the user gave from the facts you would have to invent. An unknown becomes a placeholder, `【待補：…】` ("to be supplied"), and goes on one open-items list. Never invent numbers, names, follower counts or dates.
- Mark an assumption as one (`假設` in a Chinese document). Below, "placeholder" and "assumption" mean these two labels.
- Check the deadline: if the reply date is close, say so politely and offer a fallback (smaller scope or later date).

## 2. Outline (drop sections that do not apply; never pad)

1. **One-page summary**: the ask, what the reader gets, what it costs the reader, the decision date.
2. **Background and goals**: measurable goals (visitors, cups sold, sign-ups), with targets marked as assumptions when they were not given.
3. **What the reader gets**: exposure (where their name appears, the expected reach with its source or a placeholder), samples, data shared afterwards, and why this shop or event is worth their time (location, audience, the user's own story). For a partner this section decides the answer, so make it concrete. State the reader's cost in their terms (cash, goods at their price, staff hours). Never price their goods with your own assumption without saying so.
4. **Plan and timeline**: a table with date, activity, owner, deliverable.
5. **Budget**: a table with item, quantity, unit price, total, who pays, and basis (quote, estimate or assumption). Compute the totals, do not type them. Add a subtotal row for each payer and state a contingency of 5–10%. Say where the proposer's own share comes from (cash, sponsors, ticket or stall fees), or use a placeholder. When you ask for a subsidy, offer to have it released against quotes or receipts.
6. **Roles**: RACI or a simple owner table, and contacts.
7. **Risks**: likelihood, impact, mitigation, owner (weather, supply, staffing, permits, food safety). Rate a dependency with under 3 days of slack as high. An event on shared or public property also covers:
   - insurance (public liability, with the amount or a placeholder)
   - fire lanes and exits kept clear (layout map)
   - noise and hours
   - the approval rule: in an apartment building, whether its bylaws let the management committee decide or a vote of all unit owners is needed. If that is unknown, say that the bylaws must be checked.
8. **Terms a partner will ask about**: brand and logo use, exclusivity, payment terms, cancellation, and the wholesale price or margin when goods are supplied.
9. **Open items and next step** with a date, then a sign-off with name and contact (a placeholder if not given).

Example of a budget row that holds up:

| Item | Quantity | Unit price | Total | Paid by | Basis |
|---|---|---|---|---|---|
| Paper cups | 500 | NT$2 | NT$1,000 | Proposer | Assumption, quote due 5 March |

## 3. Government grant applications

This covers grant plans, SBIR, community building programmes, cultural bureaus and regional revitalisation. The reader is a review panel that scores public benefit, feasibility, budget reasonableness and sustainability. There is no partner benefit or logo section.

- **Find the real programme first** (web search; official page, latest year). If the official site cannot be reached, name the programme, mark amounts and deadlines as "to be confirmed: official notice" (`【待確認：官方公告】`), and say that a deadline found only in search snippets may have passed. When the programme has its own plan format, use its headings.
- **Eligibility on page 1**: who applies (company, registered group, individual). A for-profit applicant for a community programme needs a co-applicant line (for example a community development association), or a placeholder question about it.
- **Answer the objection "this subsidises a private business"**: separate accounts, who owns equipment bought with the grant, how many years it stays open to the public, and a cap on the applicant's own use.
- **Write only what the user said.** Location ("next to the shop"), opening hours, and needs that residents mentioned in the shop get a placeholder or evidence (photo, survey count).
- **The story the panel weighs**: for a cultural bureau or an old house, the year built, the history and the original features kept; for community building, which residents take part and how many volunteers or partner groups.
- **Timeline**: permits (change of use, fire safety, structural check) come before building works, with a fallback if they fail.
- **Sustainability**: a yearly table of expected use × fee against fixed costs, showing break-even after the grant ends, and one KPI on volunteers or partners.
- **No amounts given**: the budget rows keep item, quantity, who pays and basis, with quote placeholders (`【待補：報價】`) for the amounts and the formula ready. "Sums verified" applies once the amounts are filled in.

## 4. Before saying done (report PASS or FAIL for each)

- [ ] The ask and the reader's benefit are on page 1.
- [ ] Every number has a basis column, or is labelled as an assumption or placeholder; the budget sums were verified in code.
- [ ] No fact is invented. Each placeholder appears once in its section and once on the open-items list. `docx-check` counts both, so compare unique items, not occurrences.
- [ ] Tables do not split across pages (`cantSplit` rows, table kept with its caption), and no page holds only a table of contents. Drop the table of contents under about 8 pages; at 8–12 pages it is optional and goes after the summary page, never on a page alone. Any "update the contents after opening in Word" note is removed from the delivered file.
- [ ] The tone is polite and specific, without filler. The summary page and every paragraph of prose were reread and stock AI phrases removed. No internal jargon reaches the reader: write "verified", not "computed by program".
- [ ] The file was built, `docx-check` (Word) or `deck-check` (slides) exits 0, and every rendered page was looked at.
