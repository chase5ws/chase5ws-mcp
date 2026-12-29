---
keyword: code
label: Coding
summary: Everyday coding workflow: git/GitHub, tests, tools to install first, design rules for new modules, and an engineering cheat sheet.
use: 寫程式
aliases: 寫程式, git, github, gh, push, node, npm, python, Docker, 測試, TDD, debug, 除錯, 程式腳本, CI, GitHub Actions, docker compose, compose, regex, LINE bot, Discord bot, Chrome extension, 爬蟲, scraper, 記帳 App, README, Chrome 擴充功能, extension, 補單元測試
entry: coding
check: git --version && gh --version && node --version && python3 --version
install: brew install git gh node python
setup_note: After installing, the user runs gh auth login themselves (they type the token or use the browser), then gh auth setup-git so git push uses that login.
---

# code — 寫碼（Git、GitHub CLI、Node、Python）

把寫程式要用的四個工具整合成一個 skill：Git 管版本、GitHub CLI（gh）登入 GitHub 和管 repo、Node / npm 跑 JavaScript、Python 跑 Python。新模組與有多種變體的程式另外載入 `oop-design`。

| Skill | 關鍵字 | 功能 |
|---|---|---|
| `coding` | 寫碼 | 檢查並安裝 Git / gh / Node / Python；clone、pull、commit、push、PR、npm、venv；除錯、測試、審查時的做法 |
| `oop-design` | OOP/SA 設計 | 寫碼前先寫 SA 重點；每個 repo 同一套分層；有多種變體就用註冊式工廠，新增一種＝一個新檔＋一行註冊 |
| `engineering-basics` | 工程速查 | 設計模式、OOP、SQL 執行順序、微服務、JWT、快取 |

**爬蟲（scraper）**：先看網站的 robots.txt 和使用條款，限速、不抓個資。**LINE／Discord bot、Chrome 擴充功能、docker compose、regex** 都用 `coding`。
