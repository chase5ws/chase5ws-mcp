# Patterns and values

Open the section you need. Samples are JavaScript; the shape is the same elsewhere. Values marked † were checked on the OWASP cheat sheets on 2026-12-31; check again before relying on them.

## Contents
Access per object · Input · Injection · Passwords and sessions · Cross-site requests · Headers and origins · Uploads · Outgoing requests · One-time actions · Webhooks · Dependencies · Personal data

## Access per object

The owner is part of the query, the accepted fields are a fixed list, and "not yours" looks like "not there".

```js
const UpdateTask = z.strictObject({
  title: z.string().trim().min(1).max(200),
  priority: z.enum(["low", "medium", "high"]),
}).partial();

app.patch("/tasks/:id", requireUser, async (req, res) => {
  const input = UpdateTask.safeParse(req.body);
  if (!input.success) return res.status(422).json({ error: { code: "INVALID_INPUT" } });
  const task = await tasks.updateOwned({
    id: req.params.id,
    ownerId: req.user.id,
    changes: input.data,
  });
  if (!task) return res.status(404).json({ error: { code: "NOT_FOUND" } });
  return res.json(toPublicTask(task));
});
```

- `updateOwned` runs `UPDATE ... WHERE id = ? AND owner_id = ?`, so there is no gap between check and change.
- `toPublicTask` lists the fields to return. Removing secret fields from a full record fails on the day someone adds a new secret field.
- Shared objects: check membership in the same query (join on the member table), and check the role for the action.
- A random id is not an access check. It only makes guessing slower.

## Input

- Refuse unknown fields on write requests; silent dropping hides client bugs.
- Bound every string, list, number and nesting depth. Set the body size limit at the proxy or framework, before parsing.
- Regular expressions on user text can hang on crafted input: keep them simple, cap the length first.
- Answers from third-party services are input too: parse them with a schema.

## Injection

Sort order from a fixed list, value as a parameter:

```js
const SORT = { newest: "created_at DESC", title: "title ASC" };
const order = SORT[req.query.sort] ?? SORT.newest;
const rows = await db.query(
  `SELECT id, title FROM tasks WHERE owner_id = ? ORDER BY ${order} LIMIT 50`,
  [req.user.id],
);
```

Use your driver's placeholder form. An external program, without a shell:

```js
await execFile("grep", ["-F", "--", searchText, filePath], { timeout: 10000 });
```

Check that the program really supports `--`. If it does not, refuse values that start with `-`.

## Passwords and sessions

| Item | Value |
|---|---|
| Argon2id † | at least 19 MiB memory, 2 iterations, 1 lane |
| scrypt † | N = 2^17, r = 8, p = 1 |
| bcrypt † | only for existing systems, cost 10 or more; reads only the first 72 bytes, so cap the length |
| PBKDF2-HMAC-SHA-256 † | 600,000 iterations, when a standard demands it |
| Session id | from a secure random source, 128 bits |
| Idle limit † | 2–5 minutes for high-value, 15–30 minutes for low-risk systems |
| Absolute limit † | for example 4–8 hours for a work tool; justify anything longer |

- Measure hashing on the real server and raise the settings while sign-in stays comfortable. Re-hash old passwords at the next successful sign-in.
- Signed tokens (JWT): fix the accepted algorithm in code, check signature, expiry, issuer and audience. They cannot be recalled, so keep them short-lived and keep a way to revoke the refresh token.
- Ask for the password or a second factor again before changing e-mail, password, payout details or deleting the account.
- Compare secrets with a constant-time function.

## Cross-site requests

Pick one for cookie sessions, on every state-changing route:
1. A token bound to the session, sent in a header or form field and compared on the server; or
2. Accept only `Sec-Fetch-Site: same-origin` (or `none`). If the header is missing, compare `Origin` with your own origin; if both are missing, refuse.

`SameSite=Lax` is a second layer, not the only one: another subdomain counts as the same site.

## Headers and origins

```
Content-Security-Policy: default-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'
Strict-Transport-Security: max-age=31536000; includeSubDomains
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=()
```

- Add only the origins the page really uses. Inline scripts: a new random nonce per response instead of `'unsafe-inline'`. On a live site start with the report-only header and read the reports.
- `includeSubDomains` breaks subdomains without https: check them first. Do not add `preload` without the user's decision; it is slow to undo.
- Allowed origins: an exact list. Never echo the request's origin back, and never combine `*` with credentials.
- Private answers: `Cache-Control: no-store`, or a cache may give one user's page to another.

## Uploads

Order of checks: signed in and allowed → size at the proxy → type from content → decode and re-encode (images) → store under a generated name → serve with the detected type.

- A correct file signature proves only the first bytes. Decoding and re-encoding removes attached content and location data.
- Limit the pixel count too: a small file can unpack to gigabytes. Same for archives: limit total size and number of files while unpacking, and refuse entries that leave the target folder. Refuse archives if the feature does not need them.
- SVG and HTML can run scripts. Convert them, or serve from a separate domain as a download.
- Serve with `X-Content-Type-Options: nosniff`, and use `Content-Disposition: attachment` when no preview is needed.
- Documents from strangers that staff will open: scan them.

## Outgoing requests

```
parse the address
scheme is https, no user:password part, port is allowed
host is on the fixed list, or: resolve ALL addresses and refuse if any is
  loopback, private, link-local, unique-local, multicast or reserved (IPv4 and IPv6)
connect to the address that was checked, keep the host name for TLS and the Host header
redirects off, or repeat every check for each hop and drop credentials when the origin changes
time limit, answer size limit, do not return the raw answer or error to the user
```

Checking the name and then calling a normal fetch is not enough: the name is looked up a second time and may now point inside. Use a connection hook that checks the real address, or send the traffic through a filtering proxy. Also block the cloud metadata address (169.254.169.254) at network level.

## One-time actions

Let the database choose the winner:

```sql
UPDATE coupons SET used_by = ? WHERE code = ? AND used_by IS NULL;
UPDATE accounts SET balance = balance - ? WHERE id = ? AND balance >= ?;
```

Continue only if exactly one row changed. For payments and other calls that may be repeated, see the idempotency part of `architecture`.

## Webhooks

Check the signature over the **raw** body before parsing, in constant time. Refuse old timestamps (about five minutes). Store the event id under a unique constraint so a repeat does nothing. Then fetch the current state from the provider for anything about money, instead of trusting the amount in the message.

## Dependencies

| Manager | Frozen install | Audit |
|---|---|---|
| npm | `npm ci` | `npm audit` |
| pnpm | `pnpm install --frozen-lockfile` | `pnpm audit` |
| Yarn 2+ | `yarn install --immutable` | `yarn npm audit -A -R` |
| Python | install from a locked file with hashes | `pip-audit` |

Triage: critical or high and reachable at run, build or deploy time → fix now. Not reachable → soon, with a reason and a review date. Medium in production → next release. Install scripts run with your rights: keep them off by default and allow only reviewed packages.

## Personal data

| Class | Examples | Handling |
|---|---|---|
| Not personal | totals, anonymous counts | normal |
| Personal | name, e-mail, IP, device id | purpose, access control, part of export and deletion |
| Sensitive | health, money, exact location, ID numbers, children | strong reason to collect, tighter access, encryption, access log |

Sending it to an analytics, advertising or AI service is sharing: the user must decide, and usually needs consent and a contract.
