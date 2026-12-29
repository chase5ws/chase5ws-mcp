---
name: tech-doc
description: >-
  System analysis and design documents (SA/SD 規格書), OOP design documents and architecture docs:
  pick the document type, follow a fixed outline, choose the UML views that earn their place, write
  the OOP design (responsibilities, relationships, SOLID, patterns), keep requirements traceable,
  check quality, then deliver as .docx, Markdown or PDF. Use when asked for 系統分析、
  系統設計、規格書、需求規格、設計文件、OOP 文件、UML、類別圖、循序圖、架構文件、ADR.
---

# tech-doc — SA/SD and OOP technical documents

Talk to the user in their own language; write the document in the language the user asked for (default: Traditional Chinese with English technical terms in parentheses on first use, e.g. 類別圖（Class Diagram）).

A good technical document lets a new engineer build or change the system without asking the author. Every section must answer a question a reader will actually have; a section that only restates another one is deleted.

Not an SA/SD document (PRD, interview questions, meeting minutes, API reference, one single diagram)? Use only the parts here that help and keep it short. A feature spec for engineers and QA (「功能規格」 with data, states, APIs, tests) uses this skill's one-feature rules, diagram rules (2b) and review steps 2–7; Word files then go through `docx-check`.

Not a technical document: 企劃書, 提案, 活動企劃 or a partner proposal is `proposal-doc`.

## 1. Decide the document before writing

Ask (or infer from the request and the repo) and state in one line at the top of your reply:

| Question | Options |
|---|---|
| Type | SRS 需求規格書 · SA 系統分析書 · SD 系統設計書 · OOP 設計文件 · Architecture 架構文件 (arc42/C4) · ADR 決策紀錄 |
| Reader | 客戶/PM（what & why） · 工程師（how） · 審查者/老師（completeness, rigor） |
| Source of truth | Existing code (reverse-document it) · Requirements text · Interview/notes |
| Output | `.docx` (default for SA/SD/OOP) · Markdown in repo (`docs/`) · PDF |

- Reverse-documenting code: read the code first (`codegraph`, entry points, models, routes, tests). Every class, table and endpoint you name must exist; mark anything inferred as 「推測」.
- SD from existing code for new engineers (senior-engineer review 2026-12-19: accuracy 8, onboarding use 6, concision 5 at 36 pages): chapter 1 is a quick start (install, system dependencies, run locally, run all tests and one test, required env var names without values); list endpoints route by route from the router code, not from a summary; before writing 「沒有測試」 grep the tests for the function name and its error message; modules outside scope still get one line with their entry file; compare the repo's own docs (ARCHITECTURE, README) with the code and list each mismatch in 待確認事項; aim for about 20 pages and move ISO 25010, EARS tables and coverage matrices to an appendix or drop them.
- Never present invented requirements, numbers or stakeholders as fact. Unknowns go to the 「待確認事項」 table with an owner.
- Only a topic given (course work, greenfield idea, 「幫我寫一份 X 系統的文件」): write sensible rules as assumptions numbered A-xx / BR-xx and marked 「假設」, list every one in 待確認事項, and say so in the 文件資訊 section. For a real project, ask first and write the agreed scope down before the document.
- Scope before writing (2026-12-18: three agents told to keep 5–7 use cases only checked it at review time and delivered 8–12 use cases and 64–74 pages): list every use case the request implies, pick at most 7 for the deep path (sequence, state, tests), and put the rest in an 「本版不含」 table with one line each. A course report or first version targets 30–45 pages, one feature about 10. A shared piece used by deep use cases (退款 used by 取消 and 檢舉; «include» if it always runs, «extend» with a condition if not) does not count toward the 7. Revising an existing document (teacher comments): tracked changes in place, a new alternate flow inside an existing use case rather than a new one, update every place the change touches (FR, BR, tests, glossary, tables, diagrams, captions), run docx-check on an accepted copy, and if the page count passes 45, say so and offer what to cut. Over 45 pages after the first build: cut text, appendix tables and duplicate diagrams; never shrink the 11 pt body or push diagram text below 7 pt to fit.
- Who writes it: the agent that was asked writes it directly; hand it to other agents only when the user asked for that.

## What each step needs

| Step | How |
|---|---|
| Source is legacy or undocumented code | Explore, trace, then write `OBS-AREA-NNN` observations in EARS form with `file:line`; pour them into §2 |
| Requirements (SRS/SA §5–6, §10) | ISO 29148 qualities, atomic acceptance criteria, EARS, ISO 25010 NFR coverage, traceability tables |
| NFR target numbers | Offer latency, availability and scale options for the user to choose; never write them unconfirmed |
| Terms, domain model, glossary | One name per concept, a list of names to avoid; class names = glossary terms |
| Architecture chapter (C4, deployment) | Evidence-only elements and edges; ownership decides internal vs external |
| Database chapter | 3NF, keys, FK ON DELETE + index, composite-index order, reversible migrations |
| OOP design quality | `oop-design`, §4 and the SOLID/pattern tables |
| Design decisions | SD §13 and the ADR block in §2 |
| API / code-level docs | OpenAPI is the source; summarize into the endpoint table |
| The file | Word, PDF, or Markdown in `docs/`: §6 |
| Presenting it as slides | Slide claims cite FR/UC/ADR IDs; check the deck with `deck-check` |

## 2. Outlines (use the one for the type; drop sections that do not apply, never pad)

**SA + OOP in one document** (the common 「系統分析與 OOP 設計文件」 request): SA §1–§7 below, then OOP §3–§7 as part 2, then traceability (FR → UC → class/sequence → test) as columns of the FR table, with a separate small matrix only for NFR, BR and constraints and one 待確認事項 table at the end.

**SA 系統分析書 / SRS**
1. 文件資訊（版本、日期、作者、修訂紀錄）
2. 簡介：目的、範圍（含不做的事）、名詞定義、參考文件
3. 現況與問題（As-Is）→ 目標（To-Be）
4. 利害關係人與使用者角色（Actor 表：角色、目標、權限）
5. 功能需求：使用案例圖 + 每個 Use Case 一張規格表（編號 UC-xx、主要參與者、前置條件、主要流程、替代/例外流程、後置條件、業務規則 BR-xx）
6. 非功能需求（NFR-xx）：效能、可用性、安全、隱私、可維護性、相容性——每條要可量測（「95% 請求 < 300 ms」，不是「要快」）
7. 資料需求：領域模型（Domain Model，概念類別圖）、資料字典
8. 介面需求：外部系統、UI 流程（活動圖或畫面流程）
9. 限制與假設、風險
10. 需求追溯矩陣（Requirement → UC → 設計元素 → 測試）
11. 待確認事項

**SD 系統設計書**
1. 文件資訊 2. 設計目標與限制（對應 NFR） 3. 架構總覽（C4 Context + Container 圖、部署圖） 4. 模組/元件設計（每個元件：職責、介面、依賴） 5. 類別設計（類別圖 + 重要類別說明） 6. 動態行為（關鍵 Use Case 的循序圖、狀態圖） 7. 資料庫設計（ERD、資料表規格、索引、交易與一致性） 8. API 設計（端點表：方法、路徑、請求/回應、錯誤碼、權限） 9. 安全設計 10. 錯誤處理與記錄 11. 測試策略 12. 部署與維運 13. 設計決策（ADR 摘要：選項、取捨、結論） 14. 追溯矩陣

**OOP 設計文件** (course or code-design oriented): 問題描述 → 需求摘要 → 領域分析（名詞動詞法找候選類別，CRC 卡）→ 類別圖（屬性、方法、可見性、關係與多重性）→ 每個類別的職責與不變條件 → 關鍵情境循序圖 → 設計原則檢查（SOLID 逐條，附具體類別為例）→ 使用的設計模式（模式名、解決什麼問題、參與類別、替代方案）→ 擴充情境（新增需求時要改哪些類別，證明 Open/Closed）→ 測試設計。

**Architecture (arc42-lite)**: 目標與品質需求 → 限制 → 系統範圍與 Context → 解決方案策略 → Building Block 視圖 → Runtime 視圖 → 部署視圖 → 橫切關注點 → 架構決策 → 風險與技術債 → 名詞表。

**ADR**: title, status (proposed / accepted / rejected / deprecated / superseded by ADR-xxx), context with numbers, drivers, ≥ 2 considered options each with a concrete pro and con, decision + rationale, consequences including negatives, how it will be confirmed. Reversible low-stakes decision → one Y-statement: 「在 <情境>，面對 <問題>，我們選 <方案> 而非 <其他>，以達成 <品質>，接受 <代價>」. Never edit an accepted ADR; supersede it.

## 3. Which diagrams (each must answer a question; ≤ 9 elements per diagram, actors not counted — split by actor or subsystem otherwise)

| Question the reader has | Diagram |
|---|---|
| Who uses the system for what? | Use Case diagram |
| What are the business concepts? | Domain model (class diagram, no methods) |
| How is the code structured? | Class diagram (attributes, key methods, visibility `+ - #`, multiplicity, association/aggregation/composition/inheritance/realization drawn correctly) |
| What happens, in order, for one scenario? | Sequence diagram (one per key use case; include the error path once) |
| How does one object's lifecycle work? | State machine diagram (only for objects with ≥ 3 states) |
| How does a business process or UI flow go? | Activity diagram / swimlanes |
| What runs where? | C4 Context → Container (→ Component only if asked), Deployment diagram |
| How is data stored? | ERD (PK/FK, cardinality crow's-foot) |

Rendering, in order of preference:
1. Write the diagram as Mermaid (`classDiagram`, `sequenceDiagram`, `stateDiagram-v2`, `erDiagram`, `flowchart`) or PlantUML text and keep it in the document's appendix or `docs/diagrams/*.mmd`, so it can be edited later.
2. For `.docx`/PDF the picture must be an image: render with `npx -y @mermaid-js/mermaid-cli -i x.mmd -o x.png -s 2` if Node is available; otherwise draw it as plain SVG (no shadows, one accent colour) and convert SVG → PNG (`file-tools` image conversion, or `sharp`). Never paste raw Mermaid code into a Word document as the diagram.
2b. Graded UML (use-case stick figures, include/extend arrows): use PlantUML. For a PNG, printed text size in pt = PlantUML font size × 0.75 × placed width in inches × render dpi ÷ image width in px (PlantUML font sizes are pixels at 96 dpi; render dpi is 96, or 192 with `-Sdpi=192` / `skinparam dpi 192`). Measured 2026-12-18: the older formula without × 0.75 overstated text by a third, so diagrams reported at 7.1 pt printed at about 5–6 pt. Keep it ≥ 7 pt or split the diagram; `docx-check --diagram-font 13 --diagram-dpi 192` computes it for every picture.
3. Check every rendered image at 100% zoom: labels readable, no overlaps, arrows point the right way, Traditional Chinese glyphs not shown as boxes (set a CJK font, e.g. `Noto Sans TC`/`PingFang TC`, via `themeVariables.fontFamily` in the Mermaid config, and make sure it is installed where `mmdc` runs).

Diagram rules that reviewers check:
- Mermaid has no use-case diagram type: draw it as `flowchart LR` (actors outside, use cases as stadium nodes `([…])` inside a `subgraph` = system boundary) or as SVG. Show actors as stick figures or labelled `((Actor))` circles, not boxes, and draw include/extend as dashed arrows labelled `<<include>>` / `<<extend>>`. A grader expects these. Mermaid cannot draw stick-figure actors: use PlantUML (`@startuml` with `actor`, `usecase`, `rectangle` boundary; needs Java and `plantuml.jar`; downloading the jar into the work folder is not an install, ask only before installing Java) or hand-written SVG when the deliverable is graded as UML; otherwise state in the caption that it is a simplified use-case view.
- Class relations: association `-->`, composition `*--` (child dies with parent), aggregation `o--`, inheritance `<|--`, realization `<|..` (implements an `<<interface>>`), dependency `..>`; multiplicity on both ends.
- C4: only elements and edges the code, config or approved design shows; a store or service is inside the boundary only if the team owns its schema/code; arrows go from initiator to dependency with an active verb + technology (「讀取 / JDBC」); same element = same name on every level; Context + Container are enough unless Component is asked for. Planned elements are marked as planned.
- ERD: many-to-many becomes a junction table; every FK shows its cardinality.
- Sequence: a path that ends early (404, 409, replayed request returns the stored result) uses `break`, never a one-branch `alt`, which means the flow continues after the response.
- Use cases: `<<include>>` when a use case always calls another (tier evaluation inside earning); `<<extend>>` only for optional behaviour inside the base use case at a named extension point. A separate later request (voiding an order) is its own use case, not an extend. A shared piece that runs only on some paths (refund only for paid cancels) is `<<extend>>` with the condition, not `<<include>>`; a timer that triggers it shows a 排程/Scheduler actor.
- State: every transition is labelled `event [guard] / action`; a self-transition is drawn when an operation keeps the state; a final-state arrow needs a real trigger; a terminal state with no event after it simply has no arrow to the final pseudo-state.
- An attribute is drawn either as a field or as an association, not both; a navigable association implies a field or a lookup in the class.
- Enums: draw `status: X` as a field or as a link to the enum class, never both, and say which in the text only if true. The enum class itself is still drawn (this satisfies "every type in a signature is drawn").
- A state guard may use only the operation's parameters and fields the object can reach. A time rule that needs an associated object's field (a booking closes 2 h before its class starts) may name it through the association (`[now < session.start − 2h]`). A caller-identity check ("only this session's doctor") belongs in the service sequence or permission rules, not on the entity transition.
- Every non-final state needs an exit (completion, timeout, cancel); a state that can stall forever is a defect.
- Concurrency walk: check every count-based rule (per-day limits, quotas) across rows, not only the row protected by a version lock; name the mechanism (unique constraint, serialized transaction, or lock on the counting row).
- A use case that `<<include>>`s another shows that call in its sequence diagram.
- Sequence returns: a call whose result is used later (a looked-up room, a member list) has a return arrow; a `void` operation is never passed as an argument (`save(x.suspend())` is wrong: call it, then `save(x)`); a skip branch (略過) must not fall through to the write after the `alt`.
- State triggers: one event per transition when guards differ; never put one guard on "A 或 B".
- Every relation or actor the text names (an «extend», a notification service) is drawn in the matching diagram.
- Course SA documents: at least one diagram of every type the course lists (use case, class, sequence, state, activity); an activity diagram with swimlanes for the most branching use case, even when the course does not list it.
- Before writing 通過 in the consistency table, check "every message = a class operation" with a script over the diagram sources (regex on `->` labels vs. class method names), not by eye.
- Every precondition such as "user is logged in" traces to an FR, a use case and an operation; the login identifier has a unique key. When login belongs to an external module, trace it to a constraint (CON-xx) naming that module and its interface instead.
- Every use-case step where an actor finds or selects something (search patient, list today's appointments) has a query operation in the class diagram and an FR.
- Every value shown to a user or sent out is reachable through a public operation on the path the sequence uses (no display of fields that have no getter or DTO).
- Every database constraint cited as a safeguard (unique index, version) has a handled failure path (`break`) in its sequence and a test case.
- Every stored counter states which operations increment and decrement it.
- When an operation depends on what a repository loads (for example which lots it returns for a date), state that condition on the repository interface once and check every sequence that uses it against that one definition.
- Every permission or business rule in a table (POS may only act on its own store's orders) becomes an FR, a guard in a sequence and a field in the command or request.
- Self-scored requirement quality of 3/3/3/3 for every FR is not credible; score honestly; anything below 2 must be rewritten, and scores of 2 are kept only with a reason — except singular: a requirement with two behaviours is split into two IDs, never kept at 2.

## 4. Writing the OOP design well

- Responsibilities first: each class gets one sentence 「負責…」. If the sentence needs 「和」 twice, split the class (SRP).
- Prefer composition; inheritance only for a true is-a with substitutable behaviour (LSP: a subclass may not strengthen preconditions or weaken postconditions).
- Depend on interfaces at module boundaries (DIP); name the interface after the role (`PaymentGateway`), not the implementation.
- Show multiplicity on every association (`1`, `0..1`, `*`, `1..*`) and say who owns the lifecycle (composition = parent deletes child).
- Patterns: name a pattern only where the code/plan really uses it; for each give the problem, the participants mapped to real class names, and the cost. Cheat sheet: `engineering-basics`.
- Invariants and error contracts: for each important method, inputs, outputs, exceptions/error codes.
- Extension check: pick one plausible future requirement and show which classes change; if many change, revisit the design.
- Depth over class count: a class or module must hide real behaviour behind a small interface. Deletion test: if deleting it makes complexity vanish, it was a pass-through — merge it. Introduce an interface only where two implementations exist or are planned (production + test double counts); say which.
- A class's interface is more than its signatures: list invariants, call-order constraints and error modes.
- Before naming a pattern, check its "when NOT to apply" : e.g. Singleton hides global state (prefer DI); Strategy for 2 fixed branches is ceremony. Smell → pattern hints: switch > 5 cases → Strategy/State; > 3 conditional construction steps → Builder; scattered SQL → Repository; logging/auth tangled in logic → Decorator/Proxy.

## 5. Requirements quality rules

- One requirement = one testable statement with an ID (FR-01, NFR-01, BR-01, CON-01, UC-01); IDs are never renumbered after deletion. Form: 「<主體> 應 <行為/性質> <對象> <條件>，以 <理由>」 (shall).
- Classify first: behaviour → FR; measurable quality → NFR; imposed and non-negotiable (law, contract, mandated tech) → CON with its source; standing policy → BR; desired outcome → goal (SMART: specific, measurable with baseline + target, achievable, relevant, dated). Compound statements are split before getting an ID.
- EARS sentence patterns keep triggers unambiguous: 「系統應…」 (always) · 「當 <事件> 時，系統應…」 · 「在 <狀態> 期間，系統應…」 · 「若 <異常條件>，則系統應…」 · 「在啟用 <功能> 時，系統應…」. One response per sentence.
- ISO/IEC/IEEE 29148 gate: score each FR/NFR/CON 0–3 (absent / implied / explicit / traceable). Necessary, unambiguous, singular and verifiable must each be ≥ 2 or the requirement is rewritten; also check appropriate, complete, feasible, correct, conforming. Verifiable = a named method (test, inspection, analysis, demonstration) + pass condition.
- Avoid ambiguous words without numbers: 快速、友善、彈性、大量、即時、等等、適當、直覺、通常、大部分.
- NFR = category + measure + threshold + operating condition + verification (「在 100 並發下，95% 查詢 < 300 ms，以 k6 驗證」). Coverage check: at least one NFR per ISO/IEC 25010 category or a stated reason it does not apply — functional suitability, performance efficiency, compatibility, usability (interaction capability), reliability, security, maintainability, portability (flexibility), and safety when the system can harm people or property.
- Acceptance criteria (Given/When/Then or EARS), each atomic: one behaviour, one precondition set, one observable outcome, one actor; happy and error paths are separate criteria; no internal class/table/route names unless the requirement is about that interface.
- Every FR, NFR and business rule maps to ≥ 1 UC or design element and ≥ 1 test in the traceability matrix; each FR states one thing and has its own acceptance criterion; no orphan rows either way; write `(none)` instead of leaving a gap. Report coverage (FR→test %, FR→UC %).
- Priority: MoSCoW against a named release; more than ~60 % Must means priorities were not really set.
- Every count stated in the text (33 FR, 29 Must, 46 tests) is recounted from the table it summarises after the last edit; in the 2026-12-19 trial the text said 29 Must while the table held 30.
- Use Case steps alternate actor/system, ≤ 10 main steps, alternatives numbered `3a`, `3b`.

- Course SA review (instructor 2026-12-19, 85/100: requirements 88, UML 82, readability 76):
  - Use case specs speak the user's language: errors are what the user sees (「座位已被預約」), not HTTP codes, locks or transactions; those go in design or API sections. A claim about the specs' style («讀者與系統交替») is checked against them.
  - One use case per actor goal (暫離, 返回, 提早離座 are three); alternate flows are numbered from the step they branch from and in that order; every in-scope use case has a sequence or activity view (a use case drawn as the first part of another's sequence diagram counts when the caption names both).
  - Every guard in a sequence diagram is computable from the call's parameters or a message shown (an authorisation guard needs the caller's ID in the call). One notation per element kind across diagrams (interfaces drawn the same way everywhere). Constructors take the same kind of argument (objects or IDs) across classes. A timed transition names its trigger (`after(30 分)`). Behaviour a table calls 不可能 matches what the class spec does (exception or not).
  - Coverage is counted per behaviour: an FR that names four operations needs a test for each before it counts as covered.
  - The delivered document has no references to material outside it (「見檢查紀錄」), no tool instructions (「按 F9 更新」), no sentences to the grader about how the document was built («為了讓每張圖不超過 9 個元素»), and each rule stated once with the others pointing to its ID.
  - Sequence diagrams: scale or pair them so no page is about half empty; landscape pages only when the diagram fills them.

- Course SA review 2 (84/100): every state transition names an event that is a use case or system event in scope; a diagram split with `ref` keeps the order of commits and side effects across the parts; data-dictionary columns and class attributes match one to one (name, type) or the difference is stated; each business rule and error message appears in both its use case and its sequence diagram; every cross-reference ID (UC-, BR-, FR-, figure numbers) is checked to exist before delivery; no notes or questions to the teacher and no self-grading inside the document; exactly one traceability matrix.

## 6. Delivering the file

- `.docx`: build it with docx-js or python-docx (styles, headings → navigation pane, TOC, page numbers, tables with header row repeat, images), then run `docx-check`. Use real Heading 1–3 styles so the TOC works; table captions 「表 n：」 above tables, figure captions 「圖 n：」 below figures; consistent numbering.
- Markdown: one file per document under `docs/`, Mermaid blocks inline (GitHub renders them), relative links between documents.
- PDF: build the .docx then `python3 toc_pdf.py in.docx out.pdf` (a script of `docx-check`; it fills the TOC; plain LibreOffice or `file-tools` leaves it blank).
- Long documents: write section by section into the file, never hold the whole document only in the reply.

## 7. Quality gate (run before saying done; report each as PASS/FAIL)

1. Every section answers a reader question; no empty or filler sections; 「待確認事項」 lists real unknowns.
2. IDs unique and referenced; traceability matrix complete for FR, NFR and business rules (BR): each maps to a UC or design element and a test, no orphans either way.
3. Every NFR is measurable; every FR/NFR scores ≥ 2 on necessary, unambiguous, singular, verifiable; ISO 25010 categories covered or excluded with a reason.
4. Diagrams: each has a caption, ≤ 9 elements, UML notation correct (arrow heads, multiplicity, visibility), text readable at 100 %.
5. Code-backed docs: every class/table/endpoint named exists in the repo (grep it); inferred parts marked 「推測」.
6. Terminology consistent with the glossary; same thing never has two names.
7. File opens: `.docx` passes `docx-check` and renders (convert to PDF and look at page images); headings use real Heading styles and the TOC field exists (`unzip -p x.docx word/document.xml | grep -o 'TOC \\' | wc -l` ≥ 1 and `... | grep -o 'w:val="Heading1' | wc -l` ≥ 1; document.xml is one line, so `grep -c` only ever gives 0 or 1); LibreOffice may render the TOC page blank — it fills when opened in Word.
8. Hand-off test: a reader who only has this document can answer 「要改 X 功能，要動哪些類別/表/API？」.
9. Decisions: each ADR has ≥ 2 real options, a negative consequence, and a confirmation method; every named pattern has real participants and a cost.
10. Diagrams agree with each other (the most common SA/OOP defect): every message in a sequence diagram is an operation on the class diagram with the same parameters; every type named in a signature is drawn; data the logic needs (amounts, tiers) is stored in a table or attribute and loaded by a named collaborator; aggregate roots are not drawn as parts of another composition; state transitions match the operations that cause them. List each check and its result. Also check that every field named in a use case or API response exists in the class diagram or data dictionary, and that every operation an API response relies on appears in the matching sequence.
11. Prose: no puffery or filler (「值得注意的是」「不僅…更…」「無縫」「強大」), one term per concept, active sentences with numbers.

Scheduler-triggered use cases (timeouts, auto-release) have a Scheduler/Timer actor; count one toward the 7 deep use cases only if it carries its own sequence and business rules, otherwise treat it as shared like «include».

Review independence: when a subagent tool exists, have a fresh-context reviewer score the draft against gates 2–4, 9 and 10 (give it only the document and this section) before you report; otherwise self-review and say so. Self-review is lenient: in the 2026-12-18 trial the author scored UML 8 and consistency all-pass, while an independent reviewer found 15 defects and scored UML 6.
How to run gate 10 without leniency (self-review included):
- Walk each FR through every diagram, message by message, then walk each alternate path (duplicate or replayed request, not found, conflict, expired) through every later message and side effect, not only the first call; a replay must not repeat side effects such as adding spend twice.
- Every parameter in a message or state guard is in the receiver's signature or is a field it can see; every object a diagram uses has an operation that creates it, and a lookup that can return nothing has a handled path.
- Loops pass the changing value (the remaining amount), and rules enforced at a time boundary (expiry) are also checked in the operations that run before the batch job.
- The consistency table lists the defects found and fixed. A table where every check passes before each FR has been walked is not accepted.

Review passes, in this order (2026-12-18: five SA documents scored by independent reviewers; consistency rose from 5 to 7 and domain from 4 to 6 as these were added, while self-review alone marked 6–7 real defects as PASS each time):

1. Scope and size. The user's page count always wins over the sizes below. A short OOP homework (類別圖 + 循序圖 + 設計說明, 5–10 pages; instructor review 2026-12-19, 84/100): 2 key scenarios, no FR/BR/test-ID tables, SOLID table or 待確認事項 chapter (assumptions in one paragraph), no 版本 1.0, and a voice that fits the student's year; each responsibility sits in one class (rates in the pricing strategy, not in Vehicle); every class and exception in a sequence diagram appears on the class diagram or the text says exceptions are not drawn; place figures so no page is left more than a third empty. A course SA report or first version: 5–7 use cases done deeply, about 30–45 pages; say what was left out. One feature: about 10 pages, an ADR only where two real options existed, no standard-quality boilerplate (ISO 25010 lists, coverage targets) unless the feature changes them.
2. Checker scripts. `python3 check_uml.py <diagram-dir> --text <doc.txt> --forbid <glossary terms not to use>` (get it with `skill_load { name: "tech-doc", file: "scripts/check_uml.py" }`): every sequence and `ref` call against class operations and argument counts, forbidden terms, leftover placeholders (one also listed under 待確認事項 passes). Exit 0 before writing 通過 for names; add `--allow 1` when the glossary lists each banned term once. Then `docx-check <file> --diagram-font <PlantUML font size> --diagram-dpi <render dpi>` on the Word file (captions, cross-references, column widths, picture dpi, printed diagram text size, spacing). Diagram PNGs are rendered at 2× (PlantUML `-Sdpi=192` or `scale 2`).
3. Rule walk. Walk every rule of sections 3 and 4 (heading limit, each row of the which-diagram table, rendering list, every bullet) and write a table 規則檢查: rule, where checked, result, defect fixed. Rules that do not apply go in one closing row with the reasons, not one row each.
4. Adversarial pass. Every PASS row gets one concrete failing scenario you tried and why it does not fail; a PASS without one counts as not checked. At least: every role rule (403) is a guard in every sequence of its use case; every entity a sequence uses is loaded by a named repository call in that sequence; every class with ≥ 3 states has a state diagram and a state × operation table (allowed, refused with a path, or impossible with a reason), including operations from other flows; error messages do not leak existence ("already registered"), and endpoints whose codes tell "not found" from "not usable" share the lookup's rate limit.
5. Semantic checks the scripts cannot do: a side effect (notification, payment, email) runs after the commit note, not inside the transaction; rows of one table locked in one flow are locked in a fixed order (sorted by id); every report, audit or reconciliation an ADR promises can be computed from stored columns (who, when, why); every field a use case, API or NFR says is shown is in that DTO, and an NFR that limits fields keeps the ids other APIs need; each time window has one anchor used everywhere; every operation whose rule depends on time takes `now`; a temporary state (DISPUTED) records where it came from and returns there; displayed dates match the stored boundary; a "same response time" claim holds only if every branch does the same work. In sequences, a `break` exits the whole enclosing fragment (use `opt`/`alt` to skip one item), a status guard comes before the call it protects, and every variable a message uses is bound inside its loop.
6. Abuse cases. For every quota or limit, ask who gets around it by switching roles (another member books) or timing (cancel just before the penalty starts), and close or accept each in a BR. Every goal metric must be able to fail under the system's own rules (a ratio guaranteed by a BR measures nothing). For every automatic action (auto-confirm, auto-close, expiry) and every action one party can take alone (cancel, confirm, rate): how a dishonest party or a late honest one exploits or is hurt by it, and the design answer (a dispute state that pauses timers, a grace window, blind reveal of mutual ratings, a minimum count before an average). Object states follow the physical world (books that changed hands are not back on sale; a parking spot is checked for the previous car); a device that can go offline (gate, scanner) has a local fallback for the safe direction; a state a human can cause by mistake (missed check-in → NO_SHOW) has a staff correction path with an audit record. Penalties (no-show counts, suspensions) apply only to causes the user controls: a session the provider closed early or ran late, or a patient who was present but missed the call, is a separate outcome that does not count. Codes that grant access (query, check-in, cancel codes) never sit in URL paths. Money features allocate each discount to order lines (floor, remainder to the largest line) and store every discount component, so partial refunds can be computed. Stored value (points, credit, gift cards; 2026-12-19 points-spec review, rules 7): one idempotency key per ledger row type (`refund:{id}:restore`) plus a processed-event table, same key with a different body → 422; restoring value decides by `now ≥ expires_at`, not by the lot's status, and expired value comes back as a new lot; a refund of an order paid partly with points says what returns as points and what as cash, including after the original lot expired; anything that cannot be backfilled later (per-line allocation) is P0; a monthly roll-forward (opening + earned − redeemed − expired ± adjust = closing) and outstanding value by expiry month for accounting; manual adjustments have a per-operator cap and a second approver above a threshold, and a balance owed stays tied to the person's identity across re-registration. Two-party meetings (handoffs, appointments) record who failed to show (`noShowParty`) from a 回報未到場 step after a grace time, refund at once when the seller or provider is absent, and never flag the party who waited. Payouts name a payee (a gateway account reference, not raw bank data). A refund after the goods changed hands needs a return handover or admin evidence. Cap open or unpaid orders per buyer so nobody can hold stock by ordering repeatedly. The feature in the system's title (團購, 預約, 拍賣) is in the deep scope; if it is cut, rename the system.
7. Requirements hygiene: every rule a sequence enforces has its own FR and test; each test covers one path; boundaries (exactly at the deadline, rounding) get their own tests; a Must never depends on a Should; a question that blocks a core path (refunds, cancellation) gets a default marked 建議（待確認） and is designed, not left open; every 【待填】 is filled or listed in 待確認事項 with an owner.

Where it goes: the rule table, adversarial and abuse notes and checker logs go in `<name>-檢查紀錄.md` (or .xlsx) next to the document. The document itself keeps no defect log and no tables that restate the FRs: traceability is columns of the FR table, and per-requirement quality scores appear only where one is below 3.

See `references/templates.md` for copy-ready tables (Use Case spec, data dictionary, API endpoint, traceability matrix, ADR, SOLID check).
