---
name: secure-code
description: >-
  Make code safe against misuse: a short threat model, then the controls that matter (access per
  object, input and output, login and sessions, secrets, uploads, outgoing requests, dependencies,
  logs, AI features), each with a test that proves it. Use when code handles user input, accounts,
  permissions, personal data, payments, files, webhooks or AI tools, or when asked "is this secure?",
  "security review", "can someone else see this data?", "we leaked a key". Not for bots, spam and login
  floods on public forms (use bot-protection) and not for attacking systems
  (資安、安全審查、漏洞、權限、越權、SQL 注入、XSS、金鑰外洩、個資、提示詞注入).
---

# secure-code — find how it can be misused, close it, prove it

Goal: nobody can read, change or trigger something they should not, and you can show the test that proves it. Work only on code and systems the user owns or may test. Test on a local or test copy with fake data, never on live users.

## Scale it

| Task | Do |
|---|---|
| Small change that touches input, access or a secret | Name the one boundary it crosses, apply the matching row in section 2, write one refusal test |
| New feature with accounts, data, files or payments | Sections 1 to 4 |
| Review of a feature or a repository | Section 1, then section 3, report as in section 5 |
| A leak or attack is happening now | Section 6 first |

Text change, styling, a pure calculation: no security work needed. Say so and move on.

## 1. Threat model (about five minutes, half a page)

Controls added without this step are guesses: they protect what is easy to protect, not what is worth attacking.

1. **Assets**: what is worth stealing, changing or breaking? Accounts, personal data, money, admin actions, keys, paid services that cost per call.
2. **Entry points**: every way in. Pages, API routes, old API versions, webhooks, uploads, queues, scheduled jobs, command lines, admin tools, imported files.
3. **Trust boundaries**: where does a value written by someone else enter? Trust follows who **wrote** the value, not how it arrived. A file name on a shared disk, a field in a queue message, a third-party API answer and an AI model's answer are all outside input.
4. **Abuse cases**: for each entry point ask the six questions, and write down only the real ones.

| Ask | Usual answer |
|---|---|
| Can someone pretend to be another user or service? | Sign-in, signature check on webhooks |
| Can data be changed on the way or at rest? | Fixed list of accepted fields, integrity check |
| Can someone deny doing it? | Audit record of who, what, when |
| Can data leak? | Access check per object, fixed list of returned fields |
| Can it be overloaded or run up a bill? | Size caps, timeouts, limits per user |
| Can someone gain more rights? | Rights checked on the server, least privilege |

5. **Rank** by damage × how easy it is. Handle the top ones first. Each abuse case becomes a test in section 4.

Output shape:

```
Asset: invoices of other customers
Entry: GET /invoices/:id (signed-in users)
Abuse: user A changes the id and reads user B's invoice
Damage: high   Ease: trivial
Control: the query filters on the signed-in customer
Proof: test "customer A gets 404 for customer B's invoice"
```

## 2. Controls

Open [references/patterns.md](references/patterns.md) for working code and exact values when you write or fix one of these. Open [references/ai-features.md](references/ai-features.md) when the code calls an AI model, gives an AI tools, or feeds documents to it.

**Access (the most common serious bug).** Signed in is not the same as allowed.
- Check on the server, on every request, that this user may do this action on this object. Put the owner into the query itself, so a forgotten `if` cannot leak.
- Deny by default: a new route without a rule must refuse.
- Check lists, search, export, file links, counts and background jobs too. The detail page is usually right; the export is usually forgotten.
- Accept only named fields. Passing the whole request body to the database lets a user set `role`, `ownerId` or `price`.
- For another person's object, answer 404, the same as for one that does not exist. 403 confirms that it exists. Use 403 when the user may know about the object but not do this action.
- Row-level rules in the database limit rows, not columns; protect the role column separately.

**Input.** Parse once at the boundary into a typed value: type, length, range, allowed values, unknown fields refused or dropped. After that, code uses only the parsed value. Checks in the browser help the user but protect nothing. Compute prices, totals and permissions on the server.

**Output and injection.** Data must never become code.
- SQL and NoSQL: parameters only. Names of columns or sort order cannot be parameters: pick them from a fixed list.
- Shell: avoid it. If needed, call the program with an argument list, no shell, and put `--` before user values where the program supports it.
- HTML: use the framework's automatic escaping. If users may send HTML, clean it with a maintained sanitizer and a small list of allowed tags. Links from users: allow only `https`, `http` and `mailto`.
- Redirects: only to paths on your own site or a fixed list.
- Never build code, templates or object types from user data (`eval`, unsafe deserialisation, XML with external entities).

**Sign-in and sessions.** Prefer a maintained library or provider over your own.
- Passwords: Argon2id; keep an existing bcrypt or scrypt if its settings are strong enough (values in patterns).
- New session id after sign-in and after any change of rights. Logout ends the session on the server, not only in the browser.
- Both an idle limit and an absolute limit, enforced on the server.
- Session in a cookie that is `HttpOnly`, `Secure`, `SameSite=Lax`. Not in localStorage, where any injected script can read it.
- Cookies are sent automatically, so every state-changing request also needs a cross-site check (token bound to the session, or an origin check). No state changes on GET.
- Reset links: random, single use, one hour or less, and end the other sessions after a password change.

**Secrets.** From the environment or a secret manager, checked at start. A missing secret stops the program; it never falls back to a default. Never in code, browser bundle, logs, error text, URLs, command arguments or AI prompts. Separate keys for test and production, each with the smallest rights. When you find one, report file, line and kind, never the value.

**Files.** Cap the size before reading it into memory. Decide the type from the content, not from the name or the header the client sent. Re-encode images. Store under a name you generate, outside the public folder, and check access on download. For paths: resolve first, then confirm the result is inside the allowed folder by path parts, not by text prefix (`/data/app2` starts with `/data/app`).

**Deleting or moving by a computed path.** Before the call, all three: the resolved target is under an allowed root, it is below that root and not the root itself, and it is proven to belong to this job. If any fails, stop. Never fall back to a wider path.

**Outgoing requests to an address a user influences** (webhooks, import from URL, link preview). An attacker aims it at your internal network. Prefer a fixed list of hosts. Otherwise: https only, resolve all addresses, refuse private and reserved ones, connect to the exact address you checked, no redirects (or check every hop), time and size limits.

**Limits.** Cap body size, page size, time, and cost per user on expensive calls. Counters live in shared storage once there is more than one process. Public forms, sign-in floods and bots: `bot-protection`.

**Races on money, stock and one-time codes.** Check and change in one step: a unique constraint, a conditional update, or a row lock. "Read, then write" lets two requests both pass.

**Dependencies.** One lock file, installed in frozen mode. Run the package manager's audit and judge each finding by whether the weak code can be reached. An audit knows only published problems, so look at a new package itself: exact name, owner, age, install scripts. Never run a forced automatic fix; it can jump major versions. Pin build actions to a full commit id.

**Errors and logs.** Fail closed: when a check errors, refuse. The user gets a general message and a reference number; details go to the server log. Log sign-in results, refused access, admin actions and changes of rights with who, what, when, result. Remove secrets and personal data **before** the value enters the logger. An alert that nobody receives is not monitoring.

**Personal data.** Collect only with a named purpose, set how long it is kept, and make deletion reach copies, caches, search indexes and (after a stated time) backups. Data you do not hold cannot leak.

## 3. Review order

1. Draw the entry points from the real routes and jobs, not from the documentation.
2. For each one, follow the value: source → parser → check → side effect. Write down which check runs last before the side effect. No check found = finding.
3. Search for the patterns that are nearly always wrong: string-built queries, shell calls, raw HTML output, server fetch of a given URL, whole body passed to an update, routes with no access rule, secrets in code, checks switched off "for testing", swallowed errors around a check.
4. Look for what is **missing**. Scanners find bad lines; they do not find the access check that nobody wrote.
5. Confirm each finding by a test or by the exact path through the code. Drop or mark "not confirmed" what you cannot show.

Usually not a problem: placeholder values in an example settings file, clearly marked test accounts, keys meant to be public, a fast hash used as a checksum. Check before reporting.

## 4. Prove each control

A control without a refusal test is a hope. Test through the real entry point, and check that the side effect did **not** happen, not only the status code.

| Control | Proof |
|---|---|
| Access per object | User A asks for, changes, exports and deletes B's object: refused, B's data unchanged |
| Accepted fields | Request with extra `role: "admin"`: role unchanged |
| Sign-in required | Every route in the list without a session: 401 or redirect. Generate the list from the router |
| Injection | A value with quotes and tags is stored and shown as plain text |
| Session | Old cookie after logout: refused. Session id differs before and after sign-in |
| Cross-site | State-changing request with a foreign origin: refused |
| Upload | Wrong content with a right extension, oversized file, name with `../`: refused |
| Outgoing request | Loopback, private address, redirect to a private address: no connection made |
| Race | Two parallel requests for the last item: exactly one succeeds |
| Logs | Send a marker value as password or token, search all logs and errors: not found |
| Normal use | The ordinary user journey still works on the first try |

## 5. Report

Order by severity. **Critical**: reachable by a stranger or any user, with loss of data, money or control. **High**: the same but needs a condition. **Medium**: limited damage or hard to reach. **Low**: extra hardening.

```
[Critical] Any signed-in user can read any invoice
Where: src/routes/invoices.js:42
How: change the id in the address; the query has no owner filter
Fix: add the customer id to the query
Proof: test added, failed before the fix, passes after
Status: fixed | open | not confirmed
```

End with: what was checked, what was not (infrastructure, third-party settings, live configuration), and what the user must do themselves. Never write "secure"; write what was tested.

Ask the user before: changing how sign-in works, collecting a new kind of personal data, widening allowed origins or rights, loosening a limit, replacing a key.

## 6. A secret leaked or someone got in

1. Tell the user at once. The user revokes and replaces the key at the provider; deleting the line or rewriting history does not help, because copies exist.
2. Stop the way in with the smallest change. Keep logs and evidence; do not clean up first.
3. Find the reach: since when, which data, which other places use the same key or the same pattern.
4. Fix the cause, add the test, search the whole code for the same mistake.
5. If personal data was reached, tell the user that legal reporting deadlines may already be running and that a responsible person must decide.

## Before saying done

- [ ] Assets, entry points and the top abuse cases are written down
- [ ] Every entry point has a named check, or a written reason why it is open
- [ ] Each top abuse case has a refusal test that failed without the control
- [ ] The ordinary user journey was run and still works
- [ ] No secret in code, bundle, logs or your own reply
- [ ] The dependency audit was run, and each serious finding is fixed or has a reason and a date
- [ ] AI features: the checks in the AI reference were applied
- [ ] The report says what was not checked
