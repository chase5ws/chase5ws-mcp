# tech-doc templates

Copy the table you need; fill every cell or write 「N/A（原因）」. Keep IDs stable across versions.

## 修訂紀錄

| 版本 | 日期 | 作者 | 變更摘要 |
|---|---|---|---|
| 0.1 | YYYY-MM-DD |  | 初稿 |

## 角色（Actor）

| 角色 | 說明 | 目標 | 權限 |
|---|---|---|---|

## Use Case 規格（每個 UC 一張）

| 欄位 | 內容 |
|---|---|
| 編號／名稱 | UC-01 下訂單 |
| 主要參與者 | 會員 |
| 次要參與者 | 金流系統 |
| 前置條件 | 會員已登入，購物車至少一項商品 |
| 主要流程 | 1. 會員按「結帳」 2. 系統顯示訂單摘要與運費 3. 會員選付款方式並確認 4. 系統呼叫金流授權 5. 系統建立訂單並顯示訂單編號 |
| 替代流程 | 3a. 會員修改數量 → 回到 2 |
| 例外流程 | 4a. 授權失敗 → 系統顯示失敗原因，訂單不成立，購物車保留 |
| 後置條件 | 訂單狀態為「已付款」，庫存已扣除 |
| 業務規則 | BR-03 單筆訂單上限 20 件 |
| 對應需求 | FR-05, FR-06, NFR-02 |

## 非功能需求

| 編號 | 類別 | 需求（可量測） | 驗證方式 |
|---|---|---|---|
| NFR-01 | 效能 | 95% 查詢 API 回應 < 300 ms（100 並發） | k6 負載測試 |
| NFR-02 | 安全 | 密碼以 bcrypt（cost ≥ 12）雜湊 | 程式碼審查 |

## 資料字典

| 資料表 | 欄位 | 型別 | 必填 | 預設 | 鍵／索引 | 說明 |
|---|---|---|---|---|---|---|

## 類別說明（每個重要類別）

| 類別 | 職責（一句） | 主要屬性 | 主要方法（輸入 → 輸出／例外） | 協作類別 | 不變條件 |
|---|---|---|---|---|---|

## API 端點

| 方法 | 路徑 | 權限 | 請求 | 成功回應 | 錯誤碼 | 對應 UC |
|---|---|---|---|---|---|---|

## SOLID 檢查

| 原則 | 本設計怎麼做到（指名類別） | 已知違反與理由 |
|---|---|---|
| SRP |  |  |
| OCP |  |  |
| LSP |  |  |
| ISP |  |  |
| DIP |  |  |

## 設計模式

| 模式 | 解決的問題 | 參與類別（實際名稱） | 代價／替代方案 |
|---|---|---|---|

## 需求追溯矩陣

| 需求 | Use Case | 設計元素（類別／表／API） | 測試案例 | 狀態 |
|---|---|---|---|---|

## ADR

| 欄位 | 內容 |
|---|---|
| 編號／標題 | ADR-001 採用 PostgreSQL |
| 狀態 | 提議／接受／取代（被 ADR-00x） |
| 背景 | 要解決什麼、限制是什麼 |
| 決策 | 選了什麼 |
| 考慮過的選項 | 各選項優缺點 |
| 後果 | 好處、代價、之後要注意的事 |

## 待確認事項

| # | 問題 | 影響章節 | 負責人 | 期限 |
|---|---|---|---|---|

## Mermaid starters

```mermaid
classDiagram
  class Order {
    -id: OrderId
    -status: OrderStatus
    +place() void
    +cancel(reason: string) void
  }
  class OrderLine { -qty: int }
  class PaymentGateway { <<interface>> +authorize(amount: Money) AuthResult }
  Order "1" *-- "1..*" OrderLine : contains
  Order ..> PaymentGateway : uses
```

```mermaid
sequenceDiagram
  actor M as 會員
  participant O as OrderService
  participant P as PaymentGateway
  M->>O: 確認結帳
  O->>P: authorize(amount)
  alt 授權成功
    P-->>O: ok
    O-->>M: 訂單編號
  else 授權失敗
    P-->>O: declined
    O-->>M: 失敗原因
  end
```

```mermaid
stateDiagram-v2
  [*] --> 待付款
  待付款 --> 已付款: authorize() [授權成功]
  待付款 --> 已取消: cancel() [未付款] / 釋放庫存
  已付款 --> 已出貨: ship() [已揀貨] / 寄出通知
  已出貨 --> 已完成: confirmReceipt()
  已完成 --> [*]: archive() [完成滿 30 天]
```

```mermaid
erDiagram
  MEMBER ||--o{ ORDER : places
  ORDER ||--|{ ORDER_LINE : contains
  PRODUCT ||--o{ ORDER_LINE : "ordered in"
```
