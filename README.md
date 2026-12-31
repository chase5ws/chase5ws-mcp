# TrainedByChase · ver 21

<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/brand/logo-dark.png"><img src="assets/brand/logo.png" width="128" alt="TrainedByChase logo"></picture></p>

Chase 親手調教的 AI skill，貼上網址就能用 · AI skills tuned by Chase; add one URL and your AI can use them

![Node.js](https://img.shields.io/badge/Node.js-%E2%89%A520.9-339933?logo=nodedotjs&logoColor=white) ![Platform](https://img.shields.io/badge/platform-MCP%20server-555555) ![License](https://img.shields.io/badge/license-MIT-blue)

線上網站 / Live: https://mcp.chase5ws.com · 作者網站 / Author: https://chase5ws.com

## 1. 這是什麼 / What it is

同一個人常輪流用好幾個 AI，每個都要重新教一次做事方法，skill 也得各裝一份。這個 MCP 把通用規則、skill 和經驗放在同一個網址：AI 連上就收到規則，遇到符合的工作再載入對應的 skill。

People often switch between several AI tools, and each one has to be taught the same working habits again. This MCP keeps the shared rules, skills and lessons at one URL: a connected AI receives the rules at once and loads a skill when the task fits.

不用帳號、不用密碼、只能讀，也不保存使用者的對話或資料。 / No account, no password, read-only, and it stores no conversations or user data.

## 2. 連接 / Connect

```text
https://mcp.chase5ws.com
```

網址後面加 `/v` 和數字可固定用某一版；不加就是目前的正式版。 / Add `/v` and a number to stay on one version; without it you get the current one.

| 網址 / URL | 內容 / Content |
|---|---|
| `https://mcp.chase5ws.com/v1` | 第一版 / First version |
| `https://mcp.chase5ws.com/v2` | 小工作直接做，不載入 skill / Small tasks load nothing |
| `https://mcp.chase5ws.com/v3` | 長對話摘要、agent 迴圈、只改指定檔案 / Long-chat summaries, agent loops, staying in scope |
| `https://mcp.chase5ws.com/v4` | 先用自己的話說出目標並等你確認、實證驗收、不寫註解 / Restate the goal and wait for a yes, prove it empirically, no comments |
| `https://mcp.chase5ws.com/v6` | 目前版本：說出需求沒寫清楚的地方、交接更完整；v5 沒贏過 v4，沒有上線 / Current: names what the request leaves open, better handoffs; v5 did not beat v4 and was never released |

目前版本寫在 `skills/VERSION`，舊版與預覽版在 `versions/<數字>/`。 / The current version is in `skills/VERSION`; older and preview versions are in `versions/<number>/`.

| 工具 / Tool | 設定 / Setup |
|---|---|
| Claude 網頁版、App / Claude web and app | Customize → Connectors → Add custom connector，貼上網址 / paste the URL |
| Claude Code | `claude mcp add --transport http mcp-chase5ws https://mcp.chase5ws.com` |
| 其他支援 MCP 的 AI / Other MCP clients | 新增 Streamable HTTP 伺服器，貼上網址 / Add a Streamable HTTP server with the URL |
| 只能聊天的 AI / Chat-only AIs | 請它讀 `https://mcp.chase5ws.com/s` / Ask it to read the public index |

## 3. 功能 / Features

| 功能 / Feature | 說明 / Description |
|---|---|
| 規則 / Rules | 連線時自動送出 `skills/RULES.md` 與做事方法；`boost` 可再讀一次 / Sent on connect; `boost` returns them again |
| Skills | `skill_list` 列出每個 skill 的適用情境，`skill_load` 載入 / `skill_list` shows when each skill applies, `skill_load` loads it |
| 通用經驗 / General lessons | 各 skill 的 `LEARNED.md` / In each skill's `LEARNED.md` |
| 公開網址 / Public URLs | `/s`、`/s/<skill>`、`/s/rules` |

AI 會不會每次都主動載入 skill，由各 AI 自己決定。 / Whether an AI loads a skill on its own is up to that AI.

## 4. 自己架一份 / Run your own

需求 / Requires: Node.js 20.9+

```bash
git clone https://github.com/chase5ws/trained-by-chase.git
cd trained-by-chase
npm ci
npm start
```

| 變數 / Variable | 說明 / Description |
|---|---|
| `PUBLIC_URL` | 對外網址 / Your public URL |
| `PORT`、`HOST` | 監聽位址，預設 `3000`、`0.0.0.0` / Listen address |
| `RATE_LIMIT` | 每個 IP 的請求上限，預設 600 / Requests allowed per IP |

新增 skill / Add a skill: 建立 `skills/<group>/<skill>/SKILL.md`，再把 id 加進 `skills/PUBLIC.md`。 / Create the file, then add its id to `skills/PUBLIC.md`.

測試 / Test: `npm test`

## 5. 架構 / Architecture

```mermaid
flowchart LR
    AI["支援 MCP 的 AI<br/>MCP client"] -->|"HTTPS /"| WEB["src/web/server.js"]
    CHAT["只能聊天的 AI<br/>Chat-only AI"] -->|"HTTPS /s"| WEB
    WEB --> SKILLS["skills/<br/>規則、skill、經驗<br/>Rules, skills, lessons"]
```

## 6. 安全 / Security

伺服器沒有登入、沒有寫入功能，只回傳這個 repo 裡公開的檔案，並限制每個 IP 的請求量。漏洞請依 [SECURITY.md](SECURITY.md) 私下回報。 / The server has no sign-in and no write feature; it only returns public files from this repo and limits requests per IP. Report vulnerabilities privately per [SECURITY.md](SECURITY.md).

## 7. 作者與授權 / Author & License

<p align="center"><a href="https://chase5ws.com"><img src="https://chase5ws.com/assets/brand/author-card.png" width="640" alt="Chase Tseng, Product-minded Software Engineer. Website chase5ws.com, email support@chase5ws.com, LinkedIn linkedin.com/in/chase5ws, GitHub github.com/chase5ws"></a></p>

<p align="center"><sub>授權 / License: MIT（<a href="LICENSE">LICENSE</a>） · 標題的 ver N = 人為 commit 數 / ver N in the title counts human commits</sub></p>

## 版本評測 / Version benchmark

網站的 Benchmark 分頁（`/#benchmark`）比較不接 MCP 的原生 AI 和最新三個版本；新版要在沒看過的題目上贏過舊版（95% 範圍都大於 0）才上線，沒贏的編號跳過。重跑並更新這一頁：`BENCH_EXAM=<新的字> bench/all.sh <工作資料夾>`，先用約五分之一的題目比最新兩版，新版有進步才跑完整套（小測結果不計入正式成績）；要直接跑完整套加 `BENCH_FULL=1`。跑完提交 `bench/results.json`；出新版時在 `bench/changes.json` 補一筆改了什麼。題目來自 ClarifyCodeBench、IFBench、ArcticQA，交接（`bench/work.py`）與品質（`bench/quality.json`）是自己出的題。

The Benchmark tab (`/#benchmark`) compares the plain AI and the newest three versions; a new version goes live only if it beats the old one on unseen tasks, and failed numbers are skipped. Run `BENCH_EXAM=<new word> bench/all.sh <work folder>`: it first compares the newest two versions on about a fifth of the tasks and runs the full exam only if the new one scores higher (the small test does not count in the results; `BENCH_FULL=1` skips it). Then commit `bench/results.json`; for a new version add its changes to `bench/changes.json`.
