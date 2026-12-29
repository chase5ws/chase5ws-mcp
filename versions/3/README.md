# Skills

這裡放通用、任何 AI 都能用的自製 skill，全部分享（`PUBLIC.md`）。

Skills are grouped by keyword: `skills/<keyword>/<skill>/`. Each keyword folder has a `README.md` in Chinese (what each skill does) whose frontmatter sets `keyword`, `label`, `summary`, `use` and `aliases`, plus optional `entry`, `hidden`, `check`, `install`, `setup_note` and `part.<id>`. A skill folder holds `SKILL.md` (frontmatter `name`, `description`) plus its references and scripts.

- [`WHEN.md`](WHEN.md)：每個 skill 的適用情境。
- [`SITUATIONS.md`](SITUATIONS.md)：出現關鍵字就一次載入整組。
- [`ALWAYS.md`](ALWAYS.md)：常駐 skill。
- [`PUBLIC.md`](PUBLIC.md)：別人連進來能讀的 skill；沒列在裡面的只有登入的使用者看得到。
- [`RULES.md`](RULES.md)、[`AUTHOR.md`](AUTHOR.md)：自訂規則與作者資訊。

## AI 協作（`agent`）

| Skill | 分享給別人 | 功能 |
|---|---|---|
| `conversation-split` | 是 | 長對話門檻、主題檢查、交接後開新對話、舊對話封存 |
| `agent-design` | 是 | 設計或除錯 agent、提示、工具、記憶、多 agent |

## 寫程式（`code`）

| Skill | 分享給別人 | 功能 |
|---|---|---|
| `coding` | 是 | 檢查並安裝 Git / gh / Node / Python；clone、pull、commit、push、PR、npm、venv；除錯、測試、審查時的做法 |
| `oop-design` | 是 | 寫碼前先寫 SA 重點；每個 repo 同一套分層；有多種變體就用註冊式工廠，新增一種＝一個新檔＋一行註冊 |
| `engineering-basics` | 是 | 設計模式、OOP、SQL 執行順序、微服務、JWT、快取 |

## 技術文件與企劃書（`docs`）

| Skill | 分享給別人 | 功能 |
|---|---|---|
| `tech-doc` | 是 | SA/SD 規格書與 OOP 設計文件：範本、UML 選圖、需求追溯、品質檢查、出 .docx |
| `proposal-doc` | 是 | 企劃書、提案、活動企劃、合作提案、政府補助計畫書：結構、預算、風險、交件前檢查 |

## 檔案（`files`）

| Skill | 分享給別人 | 功能 |
|---|---|---|
| `file-tools` | 是 | 圖片互轉（jpg/png/webp/avif/gif/tiff/svg）與縮圖；Word/PPT/Excel 轉 PDF；PDF 合併、拆分、排序/刪除/旋轉頁面、浮水印、放文字/簽名/圖片、圖片 ↔ PDF |
| `docx-check` | 是 | 完成的 .docx 出件前的機械檢查：標題、圖表編號與引用、圖片與欄寬、中文空格、字太小、待補數量 |

## 簡報檢查（`slides`）

| Skill | 分享給別人 | 功能 |
|---|---|---|
| `deck-check` | 是 | 完成的 .pptx 出件前的機械檢查：標點與數字空格、字太小、填充文字、講者備註、待補數量 |

## 設計網站（`web`）

| Skill | 分享給別人 | 功能 |
|---|---|---|
| `web-ui-kit` | 是 | Bootstrap 5.3 + Icons（+ 需要時 jQuery 4）固定版本與 SRI、一份主題 token、版面與元件規則、載入/空白/錯誤狀態、三種寬度截圖檢查 |
| `loading-screens` | 是 | 10 種原創單檔載入畫面（骨架屏、圓環進度、液體波浪、AI 五點波浪、變形水滴、小遊戲、火箭升空、亂碼解碼、軌道、布幕揭露）與畫廊預覽頁 |
| `browser-qa` | 是 | 用真的瀏覽器走頁面與流程驗收：範圍與安全限制、P0/P1/P2、PASS/HOLD/BLOCK、報告存檔 |

## 防人機（`security`）

| Skill | 分享給別人 | 功能 |
|---|---|---|
| `bot-protection` | 是 | 登入、註冊、忘記密碼、公開表單、昂貴公開 API 的防護：伺服器端驗證 token、限制次數、蜜罐、不洩漏帳號、上線前驗收清單 |

## 英文教練（`media`）

| Skill | 分享給別人 | 功能 |
|---|---|---|
| `english-coach` | 是 | 英文口說練習與糾正 |
