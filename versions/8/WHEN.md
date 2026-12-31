# When to Use Skills

When to load each skill. Check this table before starting any task: if a row fits, immediately `skill_load` that skill and follow it without waiting for the user to name it (`skill_list`, `start_here` and `/s` display this).
Edit the right column directly (no `|` or newlines), or edit on the website's Active skills page and click Save; also editable via `skill_when` or `easy-mcp when <skill> "<when>"`.
If no row fits, answer directly without a skill.

## Coding

| Skill | When to use |
|---|---|
| `test-first` | Adding or changing behaviour that tests can prove, or adding tests to old code (先寫測試、TDD、補測試) |
| `root-cause` | Bug, crash, failing or flaky test, something that worked before (除錯、找原因、壞了、偶爾失敗) |
| `code-review` | Reviewing a change or PR, simplifying code, answering review comments (審查程式、看 PR、簡化程式) |
| `architecture` | System shape, service boundaries, API contract, migration, recording a technical decision (系統架構、API 設計、架構決策) |
| `oop-design` | New module or class design, several variants of one thing, choosing a design pattern, refactoring for cohesion and coupling (物件導向、類別設計、設計模式、重構). Not for system shape: `architecture` |
| `coding` | Writing or editing code with git, GitHub, npm or Python; setting up the tools (寫程式、commit、push、PR) |
| `engineering-basics` | Looking up SQL order, indexes, caching, JWT, queues or interview questions (SQL、快取、面試考題) |

## AI collaboration

| Skill | When to use |
|---|---|
| `skill-writer` | Creating, testing or improving an agent skill or SKILL.md (寫 skill、測試 skill) |
| `conversation-split` | Chat is long, the topic changed, or the user wants a new chat or a handoff (分主題/對話太長/開新對話/交接) |
| `agent-design` | Building or debugging an AI agent, prompt (提示詞), tools or memory |

## Web and security

| Skill | When to use |
|---|---|
| `secure-code` | Security of code that handles input, accounts, permissions, secrets, uploads or AI tools (資安、權限、漏洞). Bots and form floods: `bot-protection` |
| `web-ui-kit` | Any web page or admin panel (Bootstrap 5, jQuery) |
| `loading-screens` | Building web/app loading states (skeletons, progress rings, liquid waves, AI typing dots, morphing drops, wait mini-games, rocket launch, text decode, orbits, curtain reveal) or choosing a loader for wait duration |
| `browser-qa` | Testing pages or flows in a real browser, acceptance checks, re-testing a fix, or writing a browser test report (瀏覽器測試、走流程、驗收頁面、複測) |
| `bot-protection` | Building or reviewing an entry strangers can reach (login, sign-up, forgot password, public form, costly public API): Turnstile, rate limits, honeypot (防人機、驗證碼、撞庫、灌爆表單). |

## Files and documents

| Skill | When to use |
|---|---|
| `systems-analysis` | Analysing a business problem or whole system: actors, use cases, rules, requirements, domain model (系統分析、需求分析、使用案例、流程) |
| `tech-doc` | Producing or checking the SA, SD or OOP design document itself, with UML (系統分析書、系統設計書、設計文件). For the analysis itself: `systems-analysis` |
| `proposal-doc` | Content of a business or event proposal (企劃書/提案/活動企劃/合作提案): structure, budget, risks; also reviewing someone's proposal (審查企劃書) against the same structure. Company events (尾牙/春酒) too. Also government grant applications (補助計畫書, SBIR, 社區營造). |
| `clear-writing` | Writing, polishing, shortening or translating an email, message, post or article (寫信、回信、貼文、文案、潤稿、翻譯). Not for proposals or specs |
| `docx-check` | Running mechanical checks on a finished .docx (headings, captions and cross-references, image and table widths, Chinese spacing, tiny or filler text, 【待補】 count) before rendering it. Not for building the file or judging content |
| `deck-check` | Running mechanical text checks on a finished .pptx (spacing around Chinese punctuation and numbers, tiny fonts, filler text, missing speaker notes, 【待補】 count) before the render check. Not for building decks or judging layout |
| `file-tools` | Image convert or resize, Office to PDF, PDF merge, split, watermark or stamp (合併/分割/浮水印/蓋章). Not for reading, forms, passwords, redaction, signing or compression |

## Decisions

| Skill | When to use |
|---|---|
| `requirements-spec` | Turning a fuzzy wish into an agreed spec before building (需求不清楚、釐清需求、寫規格) |
| `work-plan` | Splitting agreed work into ordered tasks with proof for each (拆任務、實作計畫、步驟) |
| `verify-done` | Proving that work is finished before saying so (驗收、確認做完、上線前檢查) |
| `decision-help` | Choosing between options, whether to do something, or ranking tasks (該選哪個、該不該、優先順序) |

## Language

| Skill | When to use |
|---|---|
| `english-coach` | User says 「Coach Sam」 or wants to practice spoken or workplace English |
