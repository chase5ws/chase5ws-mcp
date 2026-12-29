---
name: proposal-doc
description: >-
  Content and structure of a non-technical business document: 企劃書, 提案, 活動企劃, 合作提案,
  sponsorship or partner proposals, internal project plans. Decides what goes in and in what order;
  the file itself is then built as Word or slides.
---

# proposal-doc — business proposals and plans

Use for 企劃書 / 提案 / 活動企劃 / 合作提案 and similar documents written to get a decision or a yes from someone. Technical specs go to `tech-doc`; government grant applications use §2b here. Business plans for investors and advertising copy need a different structure.

## 1. Before writing

- Who reads it and what you want them to decide (approve budget, co-sponsor, supply goods). Write that ask in one sentence; everything else supports it.
- Facts the user gave vs facts you would have to invent. Unknowns become 【待補：…】 placeholders and go to one open-items list; never invent numbers, names, follower counts or dates.
- Deadline realism: if the reply date is close, say so politely and offer a fallback (smaller scope, later date).

## 2. Outline (drop sections that do not apply; never pad)

1. One-page summary: the ask, what the reader gets, cost to the reader, decision date.
2. Background and goals: measurable goals (visitors, cups sold, sign-ups) with targets marked 假設 when not given.
3. What the reader gets: exposure (where their name appears, expected reach with source or 待補), samples, data shared afterwards, and why this shop or event is worth their time (location, audience, the user's own story). For a partner this section decides the answer; make it concrete. State the reader's cost in their terms (cash, goods at their price, staff hours); never price their goods with your own assumption without saying so.
4. Plan and timeline: table with date, activity, owner, deliverable.
5. Budget: table with item, quantity, unit price, total, who pays, basis (quote / estimate / 假設); totals computed, not typed; a subtotal row per payer; contingency 5–10 % stated. Say where the proposer's own share comes from (cash, sponsors, ticket or stall fees) or mark it 【待補】; when asking for a subsidy, offer to release it against quotes or receipts.
6. Roles (RACI or a simple owner table) and contacts.
7. Risks: likelihood, impact, mitigation, owner (weather, supply, staffing, permits, food safety). A dependency with under 3 days of slack is rated high. Events on shared or public property also cover insurance (public liability, with the amount or 【待補】), fire lanes and exits kept clear (layout map), noise and hours, and the approval rule: for a building, whether the 規約 lets the 管委會 decide or a 區分所有權人會議 vote is needed (say 「待查規約」 if unknown).
8. Terms a partner will ask about: brand and logo use, exclusivity, payment terms, cancellation, wholesale price or margin when goods are supplied.
9. Open items (待確認) and next step with date, then a sign-off with name and contact (【待補】 if not given).

## 2b. Government grant applications (政府補助計畫書, SBIR, 社區營造, 文化局, 地方創生)

The reader is a review panel scoring public benefit, feasibility, budget reasonableness and sustainability; there is no partner benefit or logo section.
- Find the real program first (web search; official page, latest year). If the official site is unreachable, name the program, mark amounts and deadlines 【待確認：官方公告】 and say a deadline found only in search snippets may have passed. Use the program's own form headings when it has a 計畫書格式.
- Eligibility on page 1: who applies (company, 立案團體, individual). A for-profit applicant for a community program needs a co-applicant line (e.g. 社區發展協會) or a 【待補】 question about it.
- Answer the "subsidising a private business" objection: separate accounts, who owns equipment bought with the grant, years of public opening promised, cap on the applicant's own use.
- Write only what the user said. Location ("next to the shop"), opening hours, residents' needs heard in the shop: 【待補】 or backed by evidence (photo, survey count).
- Story the panel weights: for 文化局/old houses, year built, history, original features kept; for 社區營造, which residents take part and how many volunteers or partner groups.
- Timeline includes permits (用途變更, 消防, structural check) before building works, with a fallback if they fail.
- Sustainability: a yearly table of expected use × fee vs fixed costs showing break-even after the grant ends, and one KPI on volunteers or partners.
- No amounts given: budget rows keep item, quantity, who pays, basis, with 【待補：報價】 amounts and the formula ready; "sums verified" applies once amounts are filled.

## 3. Quality check (report PASS/FAIL)

1. The ask and the reader's benefit are on page 1.
2. Every number has a basis column or a 假設/待補 label; budget sums verified in code.
3. No invented facts; each placeholder appears once, in its section, plus the open-items list (docx-check counts both; compare unique items, not occurrences).
4. Tables do not split across pages (`cantSplit` rows, keep the table with its caption); no page holds only a TOC; drop the TOC under about 8 pages; at 8–12 pages a TOC is optional and goes after the summary page, never on a page alone. Remove any 「目錄於 Word 開啟後更新」 note from the delivered file.
5. Tone: polite, specific, no filler; reread the summary page and every paragraph of prose and remove stock AI phrasing (不僅…更…、值得注意的是、無縫、賦能). No internal jargon for the reader (「程式計算」); say 「已驗算」.
6. File built, then `docx-check` (Word) or `deck-check` (slides) exits 0, rendered and every page looked at.
