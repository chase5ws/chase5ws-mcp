# Output shapes for systems analysis

Copy only what the job needs. Fill every cell, or write "N/A (reason)". A small analysis uses 1, 5, 6, 7 and the open questions from 2.

## 1. Summary (first thing the reader sees)

```text
Problem:   <who> cannot <do what>, which causes <effect, how often, cost>.
Goals:     G-01 <measure> from <baseline> to <target> by <date>
In scope:  <3-7 items>      Out: <items + reason>
Decide:    <the questions or conflicts only you can answer>
Status:    ready for design | needs an answer first (Q-.., CF-..) | too uncertain, prototype <what>
```

## 2. Plain tables: use exactly these columns

| Table | Columns |
|---|---|
| Goals | ID, goal, measure, baseline, target, by, data source, guard measure |
| Stakeholders and actors | Name, kind (stakeholder / actor / both), wants, fears or loses, may decide, asked? |
| Permissions | Operation, then one column per role: all / own only / no |
| Outside systems | System, owner, data in, data out, if it is down |
| Constraints | ID, constraint, imposed by, effect |
| Assumptions and open questions | ID, assumption or question, if wrong this changes, proposed answer, owner, needed by |
| Conflicts | ID, side A says (who), side B says (who), kind, need behind each, options, recommended and who loses what, decided by and date |

## 3. Context diagram

```mermaid
flowchart LR
  B((Borrower))
  D((Desk staff))
  S[Equipment loan system]
  C[Card system<br/>outside]
  M[Mail service<br/>outside]
  B -->|loan request| S
  S -->|loan receipt| B
  D -->|return, condition| S
  S -->|card number| C
  C -->|borrower status| S
  S -->|reminder| M
```

## 4. Current process

| # | Step | Who | Input → output | Tool | Work time | Waiting | What goes wrong | Source |
|---|---|---|---|---|---|---|---|---|

Changes:

| Today | Future | Serves goal | Who must work differently |
|---|---|---|---|

Process with lanes (Mermaid has no real lanes; one `subgraph` per role is the usual replacement):

```mermaid
flowchart TB
  subgraph Borrower
    A([Asks for item]) ~~~ E([Gets item])
  end
  subgraph System
    K{Overdue item?}
    R[Refuse and show item]
    L[Record loan]
  end
  A --> K
  K -->|yes| R
  K -->|no| L
  L --> E
```

## 5. Business rules

| ID | Rule | Kind (fact / limit / calculation / trigger / permission) | Source | Owner | Status |
|---|---|---|---|---|---|
| BR-01 | A borrower holds at most 5 items at once | limit | stated, lab manager | Lab manager | confirmed |

Decision table: conditions left, result right, last column "covers". State the combination total above the table.

## 6. Use case list, then one card per deep use case

| ID | Use case | Actor | Goal served | Priority | Depth (deep / one line) |
|---|---|---|---|---|---|

| Field | Content |
|---|---|
| ID, name | UC-01 Borrow an item |
| Main actor / others | Borrower / card system |
| Starts when | The borrower asks for an item at the desk |
| Before | The borrower has a valid card |
| Main flow | 1. Borrower shows card and item. 2. System shows borrower and open loans. 3. System checks the loan rules. 4. System shows the due date. 5. Borrower accepts. 6. System records the loan. |
| Alternative | 3b. High-value item → manager approves → continue at 4 |
| Exceptions | 1a. Card unknown → system says so → ends. 3a. Overdue item → system shows it → ends, nothing lent. 6a. Item was lent in the meantime → system says so → ends |
| On success | The item is on loan to this borrower with a due date |
| Always true | An item has at most one open loan |
| Rules / requirements | BR-01, BR-02 / FR-01 to FR-05, NFR-02 |
| Open | Q-01 |

Use case diagram (simplified; Mermaid has no such type):

```mermaid
flowchart LR
  B((Borrower))
  T((Scheduler))
  M((Lab manager))
  subgraph Loan system
    U1([Borrow an item])
    U2([Return an item])
    U3([Remind about overdue items])
    U4([Approve high-value loan])
  end
  B --- U1
  B --- U2
  T --- U3
  M --- U4
  U4 -.->|"«extend» [high-value item]"| U1
```

## 7. Requirements

| ID | Requirement | Priority | From (G / UC / BR / CON) | Acceptance criteria | Test |
|---|---|---|---|---|---|
| FR-04 | If the borrower has an overdue item, then the system shall refuse the loan and show that item. | Must | UC-01/3a, BR-02 | AC-04 | TC-04 |

```gherkin
Scenario: Borrower with an overdue item
  Given a student with an item that was due yesterday
  When the student asks for another item
  Then the loan is refused
  And the overdue item and its due date are shown
```

## 8. Quality requirements

| ID | Quality area | Measure and threshold | Condition | How checked | Source |
|---|---|---|---|---|---|
| NFR-02 | Performance | 95% of item searches ≤ 1 s | 50 users at once, 10,000 items | Load test | proposed, to confirm |

## 9. Domain model and data dictionary

```mermaid
classDiagram
  class Borrower { cardNumber }
  class Item { label }
  class Loan {
    startedOn
    dueOn
    returnedOn
  }
  Borrower "1" --> "0..*" Loan : has
  Item "1" --> "0..*" Loan : is lent in
```

| Concept | Field | Meaning | Format / allowed values | Required | Created by | Personal data | Kept for |
|---|---|---|---|---|---|---|---|

## 10. States

```mermaid
stateDiagram-v2
  [*] --> Requested: ask for high-value item
  Requested --> OnLoan: manager approves
  Requested --> Refused: manager refuses
  Requested --> Expired: after 2 days
  OnLoan --> Returned: return [item complete]
  OnLoan --> Lost: report lost / invoice borrower
  Lost --> Returned: item found / cancel invoice
```

| State | approve | refuse | return | report lost | time passes |
|---|---|---|---|---|---|
| Requested | → OnLoan | → Refused | impossible: not handed out | impossible: not handed out | → Expired after 2 days |
| OnLoan | refused: already lent | refused: already lent | → Returned | → Lost | stays, reminder after due date |

Each cell is a new state, "refused" with the message, or "impossible" with the reason.

## 11. Data-flow diagram

```mermaid
flowchart LR
  B[Borrower]
  P1(("1 Record loan"))
  P2(("2 Send reminders"))
  D1[("D1 Loans")]
  B -->|loan request| P1
  P1 -->|loan| D1
  D1 -->|overdue loans| P2
  P2 -->|reminder| B
```

Rules: a process has a verb name, a flow has a noun name. Every flow starts or ends at a process, so person → store, store → store and person → person do not appear. A process with input but no output, with output but no input, or with output that its input cannot produce, is an error in the understanding. When you split a process, the same flows go in and out of the lower level.

## 12. Trace table

| Goal | Use case | Requirement / rule | Test | Gap |
|---|---|---|---|---|
| G-01 | UC-01 | FR-04, BR-02 R1 | TC-04 | |
| G-01 | UC-03 | FR-09 | (none) | test missing |
