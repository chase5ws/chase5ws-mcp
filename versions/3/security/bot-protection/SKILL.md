---
name: bot-protection
description: >-
  Keep bots and scripted abuse off public entry points: login, sign-up, forgot password, public forms and
  expensive public APIs. Server-side Turnstile (or similar) verification, rate limits per IP and account,
  honeypot fields, answers that do not reveal whether an account exists, accessible fallbacks, and a
  pre-launch checklist. Use when building or reviewing any entry a stranger can reach
  (防人機、人機驗證、驗證碼、防機器人、灌爆表單、撞庫).
---

# bot-protection — keep bots off public entry points

Talk to the user in their own language. External facts below were checked against the linked docs on 2026-12-25; open the docs again before relying on a number or field name.

## 1. Which entries need it

| Entry | Abuse | Minimum |
|---|---|---|
| Login | credential stuffing, brute force | limit per account + per IP, same answer for every failure; challenge always or after a few failures |
| Sign-up | fake accounts, mail bombing | challenge, limit per IP, confirm the e-mail before the account is usable |
| Forgot password, resend code | mail or SMS bombing, account probing | challenge, limit per target address + per IP, same answer always |
| Public form (contact, booking, comment) | spam | challenge, honeypot, limit per IP, size caps |
| Expensive public API (AI calls, search, export, upload, SMS) | cost and overload | sign-in or key where possible, quota per user/key, daily spending cap |

Not needed: static pages, and endpoints already behind sign-in that are cheap. Webhooks and machine-to-machine APIs cannot solve a challenge: use signatures or keys plus rate limits.

## 2. No single layer is enough

**Changing an entry that is already live:** a correct request from today's client must still succeed, unchanged, on the first try. Start with rate limits, one answer for every failure, a body size cap and safe parsing. Ask for a challenge only after failures, and only when the client in front can answer it; if you cannot change that client, keep to limits and growing delays (429 with `Retry-After`). Test the normal sign-in first, then the attack.

**A check that runs only in the browser protects nothing.** Bots call the endpoint directly, so every rule below is enforced on the server, before the costly work (password hash, e-mail, database write, AI call).

### Challenge: verify the token on the server
With Cloudflare Turnstile ([server-side validation](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/)):
1. The page widget yields a token, posted with the form as `cf-turnstile-response`.
2. The server POSTs `secret` and `response` (optional `remoteip`) to `https://challenges.cloudflare.com/turnstile/v0/siteverify`, with a timeout.
3. Continue only when `success` is true, and `hostname` (and `action`, if set) is what this form expects.
- A token lasts 5 minutes and is meant for one use. Missing, expired or reused → reject; the page resets the widget and gets a new token, also after any failed submit.
- Duplicate detection is not instant, so an action that must happen once still needs its own idempotency key or unique constraint.
- When retrying siteverify itself, send the same `idempotency_key`.
- Other providers: same shape, read their docs for fields and lifetimes.

### Rate limits: IP and account, both
- Count per IP and per account (or target address) separately: IP alone misses distributed attacks; account alone misses one IP trying many accounts.
- Count attempts for names that do not exist too, or the limit itself reveals which accounts are real.
- Prefer growing delays or a challenge over a hard lock, so an attacker cannot lock the owner out; keep password reset available.
- Schools, offices and mobile networks share one IP: set the IP limit looser than the account limit.
- Take the client IP from a header only when your own proxy sets it and the origin cannot be reached around that proxy; otherwise it is forgeable.
- Keep counters in shared storage when there is more than one instance. Answer `429` with `Retry-After`.

### Honeypot: a cheap extra
- An extra text field people never see: moved off-screen with CSS, `tabindex="-1"`, `autocomplete="off"`, wrapped in `aria-hidden="true"`.
- Filled in → drop the submission, answer as if it succeeded, and log it. Browser autofill can trip it, so watch the log. It stops simple bots only.

### Answers that do not leak accounts
See the [OWASP Authentication Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html).
- Login: one message (「帳號或密碼不正確」) and one status code for wrong password, unknown, locked or disabled account.
- Forgot password: always 「如果這個信箱有註冊，我們會寄出重設信」. Sign-up: same screen for new and existing addresses; tell the existing owner by e-mail.
- Similar response time: run the password hash even when the account does not exist; send mail from a queue.

## 3. Accessibility and failure
- The form works by keyboard and screen reader; errors are text next to the field, and typed content survives a failed challenge.
- Offer another way in when the challenge cannot load or pass (blocked script, old browser): a contact address, or an e-mailed link that is rate limited too.
- Decide per entry what happens when the provider is down, and write it down. Sign-up, password reset and costly APIs: refuse with a clear retry message. Low-risk forms: may accept under a much stricter limit and hold for review. Never let an outage silently switch the check off.
- A missing secret in production is an error at startup, not a skipped check.

## 4. Keys
- The site key is public. The secret key lives only in an environment variable or secret manager: never in the repo, front-end bundle, logs or chat. The user creates and enters it (RULES R3).
- Never log tokens or passwords; log entry, outcome, error code and time.
- Tests use the provider's published [test keys](https://developers.cloudflare.com/turnstile/troubleshooting/testing/); check that production does not.

## 5. Before launch
Call the endpoint directly (for example with `curl`), only on the user's own site and with small numbers:
- [ ] Every public entry is listed with its layers; none forgotten (old API versions, mobile endpoints, resend buttons)
- [ ] No token, a made-up token, an expired token and a reused token are all refused by the server
- [ ] A token from another hostname or action is refused
- [ ] The per-IP and per-account limits each trigger; a normal user is not blocked
- [ ] Existing and non-existing accounts give the same text, status and similar time on login, reset and sign-up
- [ ] A filled honeypot creates nothing and is logged
- [ ] Provider unreachable → the chosen behaviour happens
- [ ] Keyboard-only and phone-width pass; the fallback path works
- [ ] Secrets only in the environment; none in the repo, bundle or logs; no test keys in production
- [ ] Blocked attempts and cost are visible somewhere, with an alert
Report what was run and what was not.

## Not covered here
Sessions, password storage, input validation, security headers and a whole-repo security review: do them as separate work. For the walk-through in a real browser, never solve a challenge or sign in for the user.
