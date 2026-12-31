# Questions per area, and typical false alarms

Load for any ordinary or larger review. Use the parts that fit the change; it is a list of places to look, not a form to fill in.

## Correctness

- Boundaries: first, last, exactly at the limit, zero, negative, empty, one, very many.
- `0`, `""` and `false` treated as "missing" by a truth check.
- Time: zones, summer time, end of month, "today" on server and client. Money in floating-point numbers.
- Text: other scripts, emoji, case, spaces at the ends.
- Several steps: if step 2 fails, what remains of step 1? Is there a transaction or a way back?
- Two at once: read, decide, write without protection. The same message or click twice.
- Async: missing await, replies in the other order, state set after the screen is gone.
- New enum value, status or type: is it handled in **every** place that branches on it? Search for the siblings.
- New field: in the query, the type, the response, the demo path, the form and the export?
- After an error on screen: is old data still shown? After a failed optimistic update: is it put back?

## Error handling

- Empty catch, `catch → []`, `catch → null`: can the caller tell "nothing there" from "it failed"?
- A default for a required setting: the program should refuse to start instead.
- The original error lost on rethrow.
- Outside calls without a time limit; retries without a limit or pause; retry of something that must not happen twice.
- Details of internals (stack, SQL, path) shown to users.

## Security, first pass

Any "yes" → describe the path from the attacker's input to the damage, and use `secure-code` for depth.

- Does outside input reach SQL, a shell, HTML, a file path, a redirect or a server-side request?
- Is the permission checked for **this object** and on the server?
- Are keys, tokens or personal data in code, logs, addresses, test files or error texts?
- Does a request that changes something rely on a cookie alone?
- New dependency: is it the right name, maintained, compatible licence, really needed?

## Data and compatibility

- Migration: runs on a large table without a long lock? Can it be undone? Does the running old version survive it?
- Add before remove: new column, fill, switch reading, remove later. All in one release breaks the time in between.
- Public response, event, file format or command option changed: who reads it?
- Dependency update: read the change notes, one package at a time, look at the lock file. A "patch" can change behaviour.

## Design

- Does a new way of doing something stand beside an existing one? Is there a reason?
- Is special knowledge of one feature placed in shared code?
- Does the same `if` on the same kind appear in several places? Then one table or type should decide (`oop-design`).
- Did a refactor remove concepts, or only move them to other files?
- Abstraction with one user, options that nobody sets, hooks "for later": propose removing them.
- Loose types or casts that hide an unclear rule about the data.
- A file that was already very large and grows further: suggest splitting first. A signal, not a limit.
- Two purposes in one change (refactor and feature): propose to separate them.

## Tests

- Would the test fail if the feature were removed?
- Is the expected value independent of the code? Is the mock the thing being tested?
- Fixed waits, dependence on order, real clock or network.
- A gap is a finding when you can name the mistake that would pass unnoticed.

## Speed

- A query or request per item, when the number of items can grow.
- Lists without a limit; everything loaded to count or to show ten.
- A new filter or sort on a large table without an index: check the plan.
- Give a number or a size: "200 orders → 201 queries", not "may be slow".

## User interface

- Loading, empty, error and long-content states; keyboard and labels; double submit.
- Missing dependencies of an effect, an index as key in a list that can be reordered, server-only code in the client.

## Release

- New settings documented, and present in every environment? Safe default for a new switch?
- Can it be undone after release? How will anyone notice that it fails?

## Typical false alarms

Do not report these without evidence from this code base:

| Tempting | Why it is often wrong |
|---|---|
| "Add error handling here" | The caller, the framework or a central handler does it. Look up one level. |
| "Validate this input" | Internal function whose callers already validate. Trace one caller. |
| "May be null" | The type, the line above or a database rule excludes it. |
| "Query in a loop" | Fixed list of four entries, or the calls are already batched. |
| "Missing await" | Started on purpose without waiting. But check that errors are caught. |
| "Magic number" | 200, 404, 60, 1000, or a constant whose name explains it. |
| "Function too long" | A flat list, table or switch. Length is not complexity. |
| "Insecure random" | Used for animation, jitter or sampling, not for tokens. |
| "Hard-coded value" | In a test, where literals are right. |
| "Add docs, comments, types" | The project does not use them, or has a rule against them. |
| "This API does not exist" | It is newer than your knowledge. Look at the installed version. |
| "Race condition" | Only one writer exists. Name the two actors or drop it. |
| "Use library or pattern X instead" | Taste, unless you can name a failure of the present one. |

The reverse error exists too: a real bug softened into "you might consider". If it will fail for users, say that it will fail.
