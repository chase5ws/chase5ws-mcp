---
name: tech-doc
description: >-
  Produce and check the formal SA, SD, OOP design or architecture document (or an ADR): choose the type, follow a
  fixed outline, pick and render UML, keep IDs traceable, run the diagram checker and quality gate, deliver
  Word, Markdown or PDF. Use when asked to "write the design document", "make the SRS / SDD file", "turn this
  analysis into a document", "document this codebase", or "check that the diagrams match". Not for doing the
  analysis itself (`systems-analysis`), deciding the system shape (`architecture`) or classes (`oop-design`), or
  proposals (`proposal-doc`).
  （系統分析書、系統設計書、規格書、設計文件、OOP 文件、UML、類別圖、循序圖、架構文件、ADR）
---

# tech-doc

Goal: a document that lets a new engineer build or change the system without asking the author, and whose text, tables and diagrams never contradict each other. Every section answers a question a reader really has. A section that only repeats another one is deleted.

This skill writes and checks the document. The content comes first, from `systems-analysis` (problem, rules, use cases, requirements), `architecture` (system shape, APIs, data) and `oop-design` (classes). If that content does not exist yet, do that work before the document.

## Scale it

| Request | Size and steps |
|---|---|
| One diagram, an API table, one decision | Only that part, plus the diagram rules or the ADR shape. No document around it. |
| One feature | About 10 pages: scope, rules, use cases, data, states, APIs, tests. An ADR only where two real options existed. No standard-quality boilerplate. Review passes 2-7. |
| Short OOP homework | 5-10 pages: class diagram, 2 key scenarios, explanation. No requirement or test ID tables, no open-questions chapter (put assumptions in one paragraph). Write at the student's level. |
| Course report or first version of a system | 30-45 pages, 5-7 deep use cases. All steps. |
| Design document from existing code, for new engineers | About 20 pages. See "From existing code". |

The user's own page count always wins. Agents that check the size only at the end deliver double the pages, so fix the scope before writing: list every use case, pick at most 7 for the deep path (sequence, states, tests), and put the rest in a "Not in this version" table with one line each. A shared piece used by deep use cases does not count towards the 7. A timer-driven use case counts only if it has its own sequence and rules.

More than 45 pages after the first build: cut text, appendix tables and duplicate diagrams, or tell the user what could go. Never shrink the 11 pt body text or push diagram text below 7 pt to fit.

## 1. Decide before writing

State these in one line at the top of your reply. Take them from the request, and ask only for what you cannot infer.

| Question | Options |
|---|---|
| Type | SA / SRS · SD · OOP design · SA + OOP in one · Architecture (arc42 / C4) · ADR |
| Reader | Customer or PM (what and why) · engineer (how) · reviewer or teacher (complete, rigorous) |
| Source of truth | Existing code · requirements text · interview notes · finished analysis |
| File | `.docx` (default for SA, SD, OOP) · Markdown in the repository's `docs/` · PDF |
| Language | The one the user asked for, otherwise the language the user writes in |

**Document in Traditional Chinese:** load `references/zh-terms.md` before you write the first heading. It holds the fixed chapter names, table headings, sentence patterns and marker words. The English names in this skill map to it one to one.

- Never present invented requirements, numbers or stakeholders as fact. Unknowns go to the Open questions table with an owner.
- Only a topic given: write sensible rules as assumptions `A-xx`, mark each as an assumption, list all of them in Open questions, and say so in Document information. For a real project, agree the scope first.
- **Revising a delivered document**: use tracked changes in place. Prefer a new alternative flow in an existing use case over a new use case. Update every place the change touches: requirements, rules, tests, glossary, tables, diagrams, captions. Check a copy with the changes accepted.

### From existing code

- Read entry points, models, routes and tests first. Every class, table and endpoint you name must exist in the code; mark what you concluded yourself as "inferred".
- Chapter 1 is a quick start: install, system packages, run locally, run all tests and one test, names of the required environment variables (never values).
- List endpoints route by route from the router code, not from a summary. Before you write "no tests", search the tests for the function name and its error message.
- Modules outside the scope still get one line with their entry file.
- Compare the repository's own documents with the code, and list each mismatch in Open questions.
- Leave out quality-standard tables and coverage matrices, or move them to an appendix.

## 2. Outlines

Drop sections that do not apply. Never fill one just to have it.

**SA / SRS**: 1 Document information (version, date, author, changes) · 2 Introduction (purpose, scope and what is out, terms, references) · 3 Current situation, problems and goals · 4 Stakeholders and actors · 5 Functional requirements (use case diagram, one card per deep use case, rules) · 6 Quality requirements · 7 Data requirements (domain model, data dictionary) · 8 Interfaces (outside systems, screen flow) · 9 Constraints, assumptions, risks · 10 Traceability · 11 Open questions.

**SD**: 1 Document information · 2 Design goals and constraints (linked to NFR) · 3 Architecture overview (C4 context and container, deployment) · 4 Components (responsibility, interface, dependencies) · 5 Class design · 6 Behaviour (sequences for key use cases, states) · 7 Database (ERD, tables, indexes, transactions) · 8 API (method, path, request, response, errors, permission) · 9 Security · 10 Errors and logging · 11 Tests · 12 Deployment and operation · 13 Design decisions · 14 Traceability.

**OOP design**: problem → requirements in short → domain analysis (nouns and verbs give candidate classes, CRC cards) → class diagram → responsibility and invariants per class → sequences for key scenarios → SOLID check with real class names → patterns used → extension scenario → test design.

**SA + OOP in one**: SA 1-7, then OOP from domain analysis onward as part 2. Traceability is columns in the FR table, plus one small table for NFR, BR and CON. One Open questions table at the end.

**Architecture (arc42, short)**: goals and quality → constraints → context → solution strategy → building blocks → runtime → deployment → cross-cutting topics → decisions → risks and debt → glossary.

**ADR**: title · status (proposed, accepted, rejected, deprecated, superseded by ADR-xxx) · context with numbers · drivers · at least 2 real options, each with a concrete pro and con · decision and reason · consequences including bad ones · how it will be confirmed. A small reversible decision needs only one sentence: "In *situation*, facing *problem*, we chose *A* over *B* to get *quality*, accepting *cost*." An accepted ADR is never edited; a new one supersedes it.

Tables to copy, with Mermaid starters: load `references/templates.md` when you start writing.

## 3. Diagrams

| Reader's question | Diagram |
|---|---|
| Who uses the system for what? | Use case |
| What are the business concepts? | Domain model (classes without methods) |
| How is the code structured? | Class diagram |
| What happens, in order, in one scenario? | Sequence, one per deep use case, with its error paths |
| How does one object live and end? | State machine, for objects with 3 or more states |
| How does a process or screen flow go? | Activity diagram with lanes |
| What runs where? | C4 context → container, deployment; component only if asked |
| How is data stored? | ERD with keys and cardinality |

- At most 9 elements per diagram, actors not counted. Split by actor or area when there are more.
- A course SA document has at least one of every type the course lists, plus an activity diagram with lanes for the use case with most branches.
- Every diagram has a caption. A relation or actor that the text names is drawn.

**Load `references/uml-rules.md` before you draw or check diagrams**: notation rules, rendering and text-size formula, and the list of contradictions between diagrams that reviewers find most.

Keep the source text (`.mmd`, `.puml`) in the appendix or in `docs/diagrams/`. A Word or PDF file gets a rendered picture, never raw diagram code. Look at each picture at 100% before you use it.

## 4. The OOP chapters

Deciding the classes is `oop-design`. The document must show:

- One sentence of responsibility per class. If it needs "and" twice, the class does too much.
- For each important method: input, output, errors. For each class: invariants, order of calls, error modes. The interface is more than the signatures.
- Multiplicity on both ends of each association, and who owns the lifecycle.
- Inheritance only for a true "is a" in which the subclass demands no more and promises no less than its parent.
- Interfaces named after the role (`PaymentGateway`) and only where two implementations exist or are planned; a test double counts. Say which.
- Each named pattern with its problem, participants by real class name, cost and alternative. A pattern without real participants is removed.
- An extension check: one likely future requirement, and which classes change. Many changes means the design goes back to `oop-design`.

### Chapters that are often thin

- **Database**: third normal form or a stated reason, keys, what deleting a parent does to its children, an index for each foreign key and each frequent query with the column order explained, and migrations that can be reversed.
- **API**: when an OpenAPI file exists it is the source; the document only summarises it in the endpoint table.
- **NFR targets**: never write a latency or availability number that nobody confirmed. Offer levels (see `systems-analysis`) and mark the value as proposed.

## 5. Requirements in the document

The full method and scoring are in `systems-analysis`. The document must meet these points:

- One requirement, one testable sentence, one ID that never changes. Each FR has its own acceptance criterion.
- Each FR, NFR and BR points to a use case or design element and to at least one test. Write `(none)` instead of hiding a gap. Give the coverage (FR → test, FR → use case), counted per behaviour.
- Use case cards speak the user's language: "This seat is already taken", not HTTP codes, locks or transactions. Those belong in the design and API sections.
- State each rule once; everywhere else refer to its ID.
- Recount every number in the text ("33 requirements, 29 Must") from its table after the last edit.
- Nothing in the document talks about the document's own making: no notes to the teacher, no self-grading, no "see the check record", no "press F9 to update".

## 6. Deliver the file

- `.docx`: build with docx-js or python-docx, using real Heading 1-3 styles, contents page, page numbers, repeated table header rows. Table captions go above, figure captions below, numbered in order. No page is left more than a third empty; use a landscape page only when the diagram fills it. Then run `docx-check`.
- PDF: build the `.docx` first, then use the PDF export in `docx-check`, which fills the contents page. A plain conversion leaves it blank.
- Markdown: one file per document under `docs/`, Mermaid inline, relative links.
- Long documents: write section by section into the file, not all in one reply.
- Slides from the document: claims cite FR, UC or ADR IDs; check with `deck-check`.
- Keep the defect log, rule table and checker output in a separate `<name>-check-record.md` beside the document.

## 7. Quality gate

Report each line as PASS or FAIL.

1. Every section answers a reader's question. Open questions lists real unknowns with owners.
2. IDs are unique, and every ID used exists. Traceability has no orphans in either direction, and there is one matrix only.
3. Each NFR has a number, a condition and a check method. Each FR and NFR is necessary, unambiguous, singular and verifiable. In a full SA each ISO/IEC 25010 area is covered or excluded with a reason.
4. Diagrams: caption, at most 9 elements, correct notation, readable at 100%.
5. From code: every class, table and endpoint exists (search for it); inferred parts are marked.
6. Terms match the glossary; one thing has one name.
7. The file opens. A `.docx` passes `docx-check`, and you looked at rendered pages. Headings and contents field are real: `unzip -p x.docx word/document.xml | grep -o 'TOC \\' | wc -l` and the same with `'w:val="Heading1'` each give 1 or more. Use `grep -o … | wc -l`, because the XML is one line and `grep -c` never gives more than 1. A contents page that is blank in LibreOffice fills when opened in Word.
8. Hand-over test: with only this document, a reader can say which classes, tables and APIs to touch for a given change.
9. Each ADR has 2 real options, a bad consequence and a way to confirm it. Each pattern has real participants and a cost.
10. Diagrams, tables and text agree: walk them as written in `references/uml-rules.md`, "Consistency walk".
11. Plain prose: no filler or praise, active sentences, numbers instead of adjectives.

## 8. Review passes, in this order

An author who checks their own work marks real defects as PASS. If you can start a separate agent, give a fresh one only the document, this gate and `references/uml-rules.md`, and let it score lines 2-4, 9 and 10. Otherwise do it yourself and say that it was a self-review.

1. **Scope and size** against the table at the top. Say what was left out.
2. **Checker script** (PlantUML files). Get it with `skill_load { name: "tech-doc", file: "scripts/check_uml.py" }`, then:

   ```bash
   python3 check_uml.py <diagram-dir> --text <document.txt> --forbid <term,term>
   ```

   It compares every call and `ref` in sequence diagrams with the operations and argument counts of the class diagram, flags a `void` result passed as an argument, and finds terms the glossary bans and leftover placeholders. A placeholder also listed under the Open questions heading passes. Add `--allow 1` when the glossary itself names each banned term once. Exit code 0 is needed before names count as PASS. Arrows listed as "not checked" are checked by hand. Mermaid sources: do the same comparison by hand or with a small script, not by eye.
3. **Word check**: `docx-check` with `--diagram-font` and `--diagram-dpi`, so the printed size of diagram text is checked too.
4. **Rule walk**: go through each rule in sections 3-5 and in `references/uml-rules.md`. Record rule, where checked, result, defect fixed. Put rules that do not apply in one closing row with the reasons.
5. **Attack pass**: for each PASS, write one concrete case that could break it and why it does not. A PASS without one counts as not checked.
6. **Behaviour pass**: the "Hidden defects" list in `references/uml-rules.md`, and the rule-breaking list in `systems-analysis` (`references/discovery.md`, part C).
7. **Requirements pass**: each rule that a sequence enforces has an FR and a test; each test covers one path; limits and rounding have their own tests; a Must does not depend on a Should; an open question on a core path has a designed default marked "proposed, to confirm"; each placeholder is filled or listed with an owner.

After a fix, run the passes it touches again. The record lists defects found and fixed; a record where everything passed the first time was not a review.

## Before saying done

- [ ] Type, reader, source, file and language were stated, and the length fits the size table or the user's number.
- [ ] All 11 gate lines are reported as PASS or FAIL with what was checked.
- [ ] The checker script ended with exit code 0, or you said why it could not run.
- [ ] You looked at every picture and at the rendered pages.
- [ ] You said who reviewed (separate agent or yourself), what was left out, and which questions are open.
