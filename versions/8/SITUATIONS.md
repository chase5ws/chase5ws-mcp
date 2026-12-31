# 情境 skill

不常駐（平常對話不載入、省 token），但 AI 一開始做下面這類工作就要自動 skill_load 右邊的 skill，不必等使用者指定。每個 skill 自己的適用情境在 `WHEN.md`；這張表分成 4 大類，出現關鍵字就一次載入整組。

- **寫軟體**：先做 SA（系統分析，步驟在 `systems-analysis`），再寫程式。
- **做網站**：寫軟體那組，加上版面與元件。
- **後端與微服務**：寫軟體那組，加上工程速查。
- **對外與登入**：任何陌生人碰得到的入口；防護與防人機。

同時符合兩類就兩組都載入（例如「做一個有登入的網站」）。**只改幾行的小修不用整組載入**：照現有寫法改最少的地方，真的碰到某個主題才單獨載那一個 skill。
左邊是情境關鍵字（用「、」分隔；使用者的訊息或要做的工作出現其中一個就算；已包含在別的關鍵字裡的字不重複列），右邊是要載入的 skill。

| 情境 | 載入 |
|---|---|
| 寫軟體、寫程式、設計程式、新功能、新模組、重構、refactor、new feature、new module | `requirements-spec`, `oop-design`, `coding`, `test-first` |
| 網站、網頁、前端、後台、UI、landing、上線、網址、SEO、搜尋排名、Google 搜尋、搜不到、關鍵字、Google 地圖、Google 商家、GEO、AI 搜尋、website、web app、frontend、admin panel | `oop-design`, `coding`, `web-ui-kit` |
| 後端、微服務、API、資料庫、系統架構、系統設計、backend、microservice、microservices、database、schema、system design、system architecture | `systems-analysis`, `architecture`, `oop-design`, `coding` |
| 登入、註冊、忘記密碼、公開表單、公開 API、資安、防人機、人機驗證、驗證碼、login、sign in、signup、sign up、public API、captcha | `bot-protection`, `secure-code` |
