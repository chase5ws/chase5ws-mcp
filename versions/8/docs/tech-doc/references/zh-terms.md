# Fixed terms for documents in Traditional Chinese

Load this when the document itself is written in Traditional Chinese. Use these names exactly, so that the outline, the checker script and the reader agree. On first use add the English term in full-width brackets: 類別圖（Class Diagram）. IDs (FR, NFR, BR, UC, CON, ADR), class names and code stay in English.

## Document types

| English | Chinese |
|---|---|
| SRS | 需求規格書 |
| SA document | 系統分析書 |
| SD document | 系統設計書 |
| OOP design document | OOP 設計文件（物件導向設計文件） |
| SA + OOP in one | 系統分析與 OOP 設計文件 |
| Architecture document | 架構文件 |
| ADR | 決策紀錄 |
| Feature spec | 功能規格 |

## Chapter names

**系統分析書／SRS**
1. 文件資訊（版本、日期、作者、修訂紀錄）
2. 簡介：目的、範圍（含不做的事）、名詞定義、參考文件
3. 現況與問題（As-Is）→ 目標（To-Be）
4. 利害關係人與使用者角色
5. 功能需求（使用案例圖、使用案例規格、業務規則）
6. 非功能需求
7. 資料需求（領域模型、資料字典）
8. 介面需求（外部系統、畫面流程）
9. 限制與假設、風險
10. 需求追溯矩陣
11. 待確認事項

**系統設計書**
1. 文件資訊 2. 設計目標與限制 3. 架構總覽 4. 模組／元件設計 5. 類別設計 6. 動態行為 7. 資料庫設計 8. API 設計 9. 安全設計 10. 錯誤處理與記錄 11. 測試策略 12. 部署與維運 13. 設計決策 14. 追溯矩陣

**OOP 設計文件**: 問題描述 → 需求摘要 → 領域分析 → 類別圖 → 類別職責與不變條件 → 關鍵情境循序圖 → 設計原則檢查（SOLID）→ 使用的設計模式 → 擴充情境 → 測試設計

**架構文件**: 目標與品質需求 → 限制 → 系統範圍與 Context → 解決方案策略 → Building Block 視圖 → Runtime 視圖 → 部署視圖 → 橫切關注點 → 架構決策 → 風險與技術債 → 名詞表

## Table headings

| Table | Chinese headings |
|---|---|
| Document changes 修訂紀錄 | 版本、日期、作者、變更摘要（初稿） |
| Actors 角色 | 角色、說明、目標、權限 |
| Use case card | 編號／名稱、主要參與者、次要參與者、前置條件、主要流程、替代流程、例外流程、後置條件、業務規則、對應需求 |
| Functional requirements 功能需求 | 編號、需求、優先級、使用案例、設計元素（類別／表／API）、測試案例 |
| Quality requirements 非功能需求 | 編號、類別、需求（可量測）、驗證方式 |
| Data dictionary 資料字典 | 資料表、欄位、型別、必填、預設、鍵／索引、說明 |
| Class description 類別說明 | 類別、職責（一句）、主要屬性、主要方法（輸入 → 輸出／例外）、協作類別、不變條件 |
| API 端點 | 方法、路徑、權限、請求、成功回應、錯誤碼、對應 UC |
| SOLID 檢查 | 原則、本設計怎麼做到（指名類別）、已知違反與理由 |
| Patterns 設計模式 | 模式、解決的問題、參與類別（實際名稱）、代價／替代方案 |
| ADR | 編號／標題、狀態（提議／接受／否決／棄用／被 ADR-xxx 取代）、背景、考慮過的選項、決策、後果、確認方式 |
| Not in this version 本版不含 | 使用案例、一行說明、理由 |
| Open questions 待確認事項 | #、問題、影響章節、建議預設、負責人、期限 |
| Check record 規則檢查 | 規則、檢查位置、結果、嘗試的反例、修正的缺陷 |

## Diagram names

使用案例圖 · 領域模型 · 類別圖 · 循序圖 · 狀態圖 · 活動圖（泳道） · 系統情境圖（C4 Context） · 容器圖（C4 Container） · 部署圖 · 實體關係圖（ERD） · 資料流程圖（DFD） · 排程（Scheduler actor）

## Requirement sentences

| Pattern | Chinese form |
|---|---|
| Always | 系統應… |
| When | 當 <事件> 時，系統應… |
| While | 在 <狀態> 期間，系統應… |
| If … then | 若 <異常條件>，則系統應… |
| Where | 在啟用 <功能> 時，系統應… |
| With reason | <主體> 應 <行為> <對象> <條件>，以 <理由> |
| NFR | 在 100 並發下，95% 查詢 < 300 ms，以負載測試驗證 |
| Responsibility of a class | 負責…（two uses of 和 mean: split the class） |
| Short ADR | 在 <情境>，面對 <問題>，我們選 <方案> 而非 <其他>，以達成 <品質>，接受 <代價> |

## Marker words

| Meaning | Use |
|---|---|
| Inferred from code | 推測 |
| Assumption | 假設 |
| Proposed, to confirm | 建議（待確認） |
| Placeholder | 【待填：說明】 (the checker finds this form) |
| Open questions heading | 待確認事項 (alone on its line; the checker looks for it) |
| Pass / fail | 通過／未通過 |
| Captions | 表 n：… above the table, 圖 n：… below the figure |
| Check record file | `<name>-檢查紀錄.md` |

## Words to avoid

- Vague without a number: 快速、友善、彈性、大量、即時、等等、適當、直覺、通常、大部分
- Filler: 值得注意的是、不僅…更…、無縫、強大
- Error text in use cases is what the user sees (座位已被預約), not a status code.
- Never in the delivered file: 見檢查紀錄, 按 F9 更新, sentences to the teacher, or why a diagram was split (為了讓每張圖不超過 9 個元素).
