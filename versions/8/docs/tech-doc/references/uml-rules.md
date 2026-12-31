# UML rules, rendering and consistency

## Rendering

1. Write the diagram as text: Mermaid or PlantUML.
2. Mermaid to picture: `npx -y @mermaid-js/mermaid-cli -i x.mmd -o x.png -s 2`. This downloads a package, so ask first where installing is not allowed. No Node: draw plain SVG (no shadows, one accent colour) and convert it with `file-tools`.
3. Graded UML with stick figures and include / extend arrows: use PlantUML (`actor`, `usecase`, `rectangle` as system border). It needs Java and `plantuml.jar`; ask before downloading or installing. Render at double size (`-Sdpi=192`). Without PlantUML, draw SVG, or say in the caption that it is a simplified use case view.
4. Printed text size in pt = PlantUML font size × 0.75 × placed width in inches × render dpi ÷ picture width in px. The 0.75 is there because PlantUML sizes are pixels at 96 dpi; without it the result is a third too high. Render dpi is 96, or 192 with `-Sdpi=192`. Keep 7 pt or more, or split the diagram.
5. Chinese text needs an installed font that has the glyphs (`Noto Sans TC`, `PingFang TC`), set with `themeVariables.fontFamily` in Mermaid or `skinparam defaultFontName` in PlantUML. Otherwise it prints as boxes.
6. Look at each picture at 100%: labels readable, nothing overlaps, arrows point the right way.

## Notation

**Use case.** Actors outside, use cases inside the system border. In Mermaid: `flowchart LR`, actors `((Name))`, use cases `([Name])`, border `subgraph`. `<<include>>` points to the part that always runs. `<<extend>>` points to the base, with its condition. A piece that runs only on some paths (refund only for a paid cancellation) is extend. A later separate request is its own use case. A timer that starts something is an actor.

**Class.** Association `-->`, composition `*--` (child dies with parent), aggregation `o--`, inheritance `<|--`, realisation `<|..` (of an `<<interface>>`), dependency `..>`. Visibility `+ - #`. Multiplicity on both ends.
- Draw an attribute as a field or as an association, not both. The same holds for `status: X` and its enum. The enum class itself is drawn.
- Every type in a signature is drawn. Exceptions too, or the text says that they are not drawn.
- An aggregate root is not a part in another composition.
- Constructors take the same kind of argument (objects or IDs) in all classes.

**Sequence.**
- A path that ends early (not found, conflict, repeated request) uses `break`, not an `alt` with one branch, which means that the flow continues. A `break` leaves the whole enclosing fragment; to skip one item in a loop use `opt` or `alt`.
- A call whose result is used later has a return arrow. A `void` operation is never an argument: call `x.suspend()`, then `save(x)`.
- A skip branch must not fall through to the write after the `alt`.
- Every guard can be computed from parameters or from a message already shown. A permission check needs the caller's ID in the call.
- An included use case appears as a call. A diagram split with `ref` keeps the order of commits and side effects.
- One style per kind of element in all diagrams.

**State.** Each arrow is `event [guard] / action`.
- One event per arrow when guards differ; never one guard on "A or B".
- A timed arrow names its trigger: `after(30 min)`.
- A guard uses only the operation's parameters and fields the object can reach; a field of a linked object is named through the link (`[now < session.start − 2 h]`). "Only this doctor may" belongs in the service sequence, not on the arrow.
- Draw a self-transition when an operation keeps the state. An arrow to the final point needs a real trigger; a last state without events has none.
- Every other state has an exit: completion, timeout or cancel.

**C4.** Only elements and links that code, config or the approved design shows; planned ones are marked. Something is inside the border only if the team owns its code or schema. Arrows go from the one who starts to the one who is used, with verb and technology ("reads / JDBC"). Same thing, same name on every level.

**ERD.** Many-to-many becomes a junction table. Every foreign key shows its cardinality.

## Consistency walk (gate line 10)

Contradiction between diagrams is the most common defect. Take each FR through every diagram, message by message. Then take each other path (repeated request, not found, conflict, expired) through **all** later messages, not only the first call. List each check with its result.

- Every message is an operation on the receiving class, with the same parameters. Check with the script, not by eye.
- Every parameter in a message or guard is in the signature, or is a field that the receiver can see. Every variable is set before it is used, also inside loops, and loops pass the changing value (the remaining amount).
- Every object in a sequence has an operation that creates it or a named repository call that loads it. A lookup that can find nothing has a path for that.
- Every step where an actor searches or selects has a query operation and an FR.
- Every value shown or sent can be reached by a public operation, and is in the response object. An NFR that limits fields keeps the IDs that other APIs need.
- Every field in a use case or API response is in the class diagram or data dictionary. Dictionary columns and class attributes match in name and type, or the difference is explained.
- Every state change matches an operation and an event in scope. What a table calls "impossible" is impossible in the class description too.
- Each class with 3 or more states has a state × operation table: allowed, refused with a path, or impossible with a reason. Include operations from other flows.
- Every permission or business rule in a table is an FR, a guard in **each** sequence of its use case, and a field in the request.
- Every precondition, such as "logged in", leads to an FR, a use case and an operation, or to a CON that names the outside module. The login name has a unique key.
- Each rule and error message is in both the use case and its sequence.
- Each deep use case has a sequence or activity view. If two share one, the caption names both.

## Hidden defects the script cannot see

**Transactions and simultaneous use**
- Notifications, payments and mail happen after the commit, not inside the transaction. A repeated request does not repeat side effects.
- A database safeguard (unique index, version) has a `break` path in the sequence and a test.
- Rules that count (per day, quota) need protection across rows, not only a version on one row. Name it: unique constraint, serialised transaction, or lock on the counter.
- Several rows of one table are locked in a fixed order (sorted by ID).
- Every stored counter says which operations raise it and which lower it.
- What a repository method returns (which records on which date) is written once on its interface, and every sequence is checked against it.

**Time and state**
- Every operation whose rule depends on time takes `now`. Each time window has one starting point used everywhere, and the displayed date matches the stored limit.
- A rule applied by a batch job at a time limit is also checked by operations that run before the job.
- A temporary state (disputed) stores where it came from and returns there.
- The status check comes before the call it protects.

**Information and access**
- Codes that give access never appear in URL paths.
- Error messages do not reveal that something exists. Endpoints whose answers separate "not found" from "not usable" share one rate limit.
- "Same response time" is true only if every branch does the same work.

**Money and stored value**
- Discounts are stored per order line, rounded down, with the remainder on the largest line, so that partial refunds can be calculated.
- One idempotency key per kind of ledger entry (`refund:{id}:restore`) and a table of processed events. Same key with a different body is refused (422).
- Returned points are judged by `now ≥ expires_at`, not by a status field. Expired value that must be returned becomes a new entry.
- A payout names an account reference at the payment provider, not raw bank data.

**Reports**
- Every report, audit or reconciliation that is promised can be calculated from stored columns: who, when, why.
