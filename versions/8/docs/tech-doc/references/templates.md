# Document tables

Copy the table you need. Fill every cell, or write "N/A (reason)". IDs stay the same across versions. For a Traditional Chinese document take the headings from `references/zh-terms.md`. Analysis tables with more detail (goals, stakeholders, decision tables, state × event) are in `systems-analysis`, `references/templates.md`.

## Document information

| Version | Date | Author | Change |
|---|---|---|---|
| 0.1 | YYYY-MM-DD | | First draft |

## Actors

| Actor | Description | Goal | Permissions |
|---|---|---|---|

## Use case card (one per deep use case)

| Field | Content |
|---|---|
| ID / name | UC-01 Place an order |
| Main actor | Member |
| Other actors | Payment provider |
| Preconditions | Member is logged in; cart has at least one item |
| Main flow | 1. Member chooses to check out. 2. System shows the summary and delivery cost. 3. Member selects a payment method and confirms. 4. System asks the payment provider to authorise. 5. System creates the order and shows its number. |
| Alternative flow | 3a. Member changes a quantity → back to 2 |
| Exception flow | 4a. Payment refused → system shows the reason; no order is created; the cart is kept |
| Postconditions | The order is paid; stock is reduced |
| Business rules | BR-03 at most 20 items per order |
| Requirements | FR-05, FR-06, NFR-02 |

## Functional requirements with traceability

| ID | Requirement | Priority | Use case | Design element (class / table / API) | Test |
|---|---|---|---|---|---|

NFR, BR and CON go in a separate small table with the same last three columns.

## Quality requirements

| ID | Area | Requirement (measurable) | How checked |
|---|---|---|---|
| NFR-01 | Performance | 95% of queries < 300 ms with 100 at once | Load test |

## Data dictionary

| Table | Column | Type | Required | Default | Key / index | Meaning |
|---|---|---|---|---|---|---|

## Class description (each important class)

| Class | Responsibility (one sentence) | Main attributes | Main methods (input → output / errors) | Works with | Invariants |
|---|---|---|---|---|---|

## API endpoints

| Method | Path | Permission | Request | Success response | Error codes | Use case |
|---|---|---|---|---|---|---|

## SOLID check

One row each for SRP, OCP, LSP, ISP, DIP:

| Principle | How this design meets it (name the classes) | Known violation and reason |
|---|---|---|

## Patterns

| Pattern | Problem it solves | Participants (real names) | Cost / alternative |
|---|---|---|---|

## ADR

| Field | Content |
|---|---|
| ID / title | ADR-001 Use PostgreSQL |
| Status | proposed / accepted / rejected / deprecated / superseded by ADR-xxx |
| Context and drivers | The problem, the limits, the numbers |
| Options | At least 2, each with a concrete pro and con |
| Decision | What was chosen and why |
| Consequences | Good, bad, what to watch |
| Confirmation | How and when we check that it was right |

## Not in this version

| Use case | One-line description | Reason |
|---|---|---|

## Open questions

| # | Question or assumption | Chapters affected | Proposed default | Owner | Due |
|---|---|---|---|---|---|

## Check record (separate file)

| Rule | Where checked | Result | Case tried to break it | Defect fixed |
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
  class OrderLine {
    -qty: int
  }
  class PaymentGateway {
    <<interface>>
    +authorize(amount: Money) AuthResult
  }
  Order "1" *-- "1..*" OrderLine : contains
  Order ..> PaymentGateway : uses
```

```mermaid
sequenceDiagram
  actor M as Member
  participant O as OrderService
  participant P as PaymentGateway
  M->>O: checkout(cartId)
  O->>P: authorize(amount)
  P-->>O: result
  break payment refused
    O-->>M: reason
  end
  O->>O: placeOrder(cart)
  O-->>M: order number
```

```mermaid
stateDiagram-v2
  [*] --> AwaitingPayment
  AwaitingPayment --> Paid: pay [authorised]
  AwaitingPayment --> Cancelled: cancel / release stock
  AwaitingPayment --> Cancelled: after(30 min) / release stock
  Paid --> Shipped: ship [picked] / notify member
  Shipped --> Completed: confirmReceipt
```

```mermaid
erDiagram
  MEMBER ||--o{ ORDER : places
  ORDER ||--|{ ORDER_LINE : contains
  PRODUCT ||--o{ ORDER_LINE : "ordered in"
```
