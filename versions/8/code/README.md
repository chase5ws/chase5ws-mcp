---
keyword: code
label: Coding
summary: Everyday coding workflow: git/GitHub, tools to install first, tests, debugging, review, architecture, design rules for new modules, and an engineering cheat sheet.
use: 寫程式
aliases: 寫程式, git, github, gh, push, node, npm, python, Docker, 測試, TDD, debug, 除錯, 程式腳本, CI, GitHub Actions, docker compose, compose, regex, LINE bot, Discord bot, Chrome extension, 爬蟲, scraper, 記帳 App, README, Chrome 擴充功能, extension, 補單元測試
entry: coding
check: git --version && gh --version && node --version && python3 --version
install: brew install git gh node python
setup_note: After installing, the user runs gh auth login themselves (they type the token or use the browser), then gh auth setup-git so git push uses that login.
---

# code: Git, GitHub CLI, Node and Python

Start with `coding`, which covers the four tools everyday coding needs: Git for versions, GitHub CLI (gh) for login and repos, Node/npm for JavaScript, and Python. It names the other skill to load for each step.

| Skill | Keyword | What it does |
|---|---|---|
| `coding` | write code | Check and install Git, gh, Node and Python; clone, pull, commit, push, pull request, npm, venv; which skill fits which step |
| `test-first` | tests | Write the failing test before the code; choose what to test and mock; add tests to old code |
| `root-cause` | debugging | Find why something is broken before changing it; flaky tests and faults in production |
| `code-review` | review | Review a change, simplify code, answer review comments |
| `architecture` | architecture | System shape, service boundaries, API contracts, migrations, recorded technical decisions |
| `oop-design` | OOP design | Class and module design, layers, design patterns, variants added without editing old code |
| `engineering-basics` | quick reference | Design patterns, OOP, SQL execution order, microservices, JWT, caching |

**Scrapers**: read the site's robots.txt and terms first, limit the request rate, and do not collect personal data. **LINE and Discord bots, Chrome extensions, docker compose and regex** all use `coding`.
