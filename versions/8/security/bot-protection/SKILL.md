---
name: bot-protection
description: >-
  Keeps bots and scripted abuse off public entry points: login, sign-up, forgot password, public forms and costly
  public APIs. Covers a challenge such as Turnstile verified on the server, rate limits per IP and account, honeypot
  fields, answers that do not reveal whether an account exists, accessible fallbacks and a pre-launch checklist. Use
  when building or reviewing an entry that a stranger can reach, or when a form is flooded with spam. Not for
  sessions, permissions, input validation or a whole security review (use secure-code).
  (防人機、人機驗證、驗證碼、防機器人、灌爆表單、撞庫、垃圾留言)
---

# bot-protection: keep bots off public entry points

Goal: a real person gets through on the first try, and a script cannot get through cheaply. The external facts below were checked against the linked documentation on 2026-12-25; open it again before you rely on a number or a field name.

## Scale it

- One low-risk form: honeypot, limit per IP, size caps, and a challenge if spam is likely or already happening.
- Login, sign-up, password reset or an API that costs money: every section here, and the full list in section 5.

## 1. Which entries need it

| Entry | Abuse | Minimum |
|---|---|---|
| Login | Credential stuffing, brute force | Limit per account and per IP, the same answer for every failure; challenge always or after a few failures |
| Sign-up | Fake accounts, mail bombing | Challenge, limit per IP, confirm the email before the account is usable |
| Forgot password, resend code | Mail or SMS bombing, account probing | Challenge, limit per target address and per IP, always the same answer |
| Public form (contact, booking, comment) | Spam | Challenge, honeypot, limit per IP, size caps |
| Costly public API (AI calls, search, export, upload, SMS) | Cost and overload | Sign-in or key where possible, quota per user or key, daily spending cap |

Not needed: static pages, and cheap endpoints that are already behind sign-in. Webhooks and machine-to-machine APIs cannot solve a challenge: use signatures or keys plus rate limits.

## 2. No single layer is enough

**When you change an entry that is already live:** a correct request from today's client must still succeed, unchanged, on the first try. Start with rate limits, one answer for every failure, a body size cap and safe parsing. Ask for a challenge only after failures, and only when the client in front can answer it. If you cannot change that client, keep to limits and growing delays (429 with `Retry-After`). Test the normal sign-in first, then the attack.

**A check that runs only in the browser protects nothing.** Bots call the endpoint directly, so every rule below is enforced on the server, before the costly work (password hash, email, database write, AI call).

### Challenge: verify the token on the server

With Cloudflare Turnstile ([server-side validation](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/)):

1. The page widget yields a token, which is posted with the form as `cf-turnstile-response`.
2. The server POSTs `secret` and `response` (optionally `remoteip`) to `https://challenges.cloudflare.com/turnstile/v0/siteverify`, with a timeout.
3. Continue only when `success` is true and `hostname` (and `action`, if set) is what this form expects.

- A token lasts 5 minutes and is meant for one use. Reject a missing, expired or reused token; the page then resets the widget and gets a new token, also after any failed submit.
- Duplicate detection is not instant, so an action that must happen only once still needs its own idempotency key or unique constraint.
- When you retry siteverify itself, send the same `idempotency_key`.
- Other providers work the same way; read their documentation for fields and lifetimes.

### Rate limits: IP and account, both

- Count per IP and per account (or target address) separately. IP alone misses distributed attacks; account alone misses one IP trying many accounts.
- Count attempts for names that do not exist too, or the limit itself reveals which accounts are real.
- Prefer growing delays or a challenge over a hard lock, so that an attacker cannot lock the owner out. Keep password reset available.
- Schools, offices and mobile networks share one IP: set the IP limit looser than the account limit.
- Take the client IP from a header only when your own proxy sets it and nobody can reach the origin around that proxy; otherwise it can be forged.
- Keep counters in shared storage when there is more than one instance. Answer `429` with `Retry-After`.

### Honeypot: a cheap extra

- Add an extra text field that people never see: moved off-screen with CSS, `tabindex="-1"`, `autocomplete="off"`, wrapped in `aria-hidden="true"`.
- When it is filled in, drop the submission, answer as if it succeeded, and log it. Browser autofill can trip it, so watch the log. It stops simple bots only.

### Answers that do not leak accounts

See the [OWASP Authentication Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html). Write the messages in the site's language.

- Login: one message ("Incorrect account or password.") and one status code for a wrong password and for an unknown, locked or disabled account.
- Forgot password: always "If this email is registered, we will send a reset link."
- Sign-up: the same screen for new and existing addresses; tell the existing owner by email.
- Similar response time: run the password hash even when the account does not exist, and send mail from a queue.

## 3. Accessibility and failure

- The form works by keyboard and screen reader. Errors are text next to the field, and typed content survives a failed challenge.
- Offer another way in when the challenge cannot load or pass (blocked script, old browser): a contact address, or an emailed link that is rate limited too.
- Decide for each entry what happens when the provider is down, and write it down. Sign-up, password reset and costly APIs: refuse with a clear message to retry. Low-risk forms may accept under a much stricter limit and hold the entry for review. Never let an outage silently switch the check off.
- A missing secret in production is an error at startup, not a skipped check.

## 4. Keys

- The site key is public. The secret key lives only in an environment variable or a secret manager: never in the repo, front-end bundle, logs or chat. The user creates it and enters it.
- Never log tokens or passwords; log the entry, outcome, error code and time.
- Tests use the provider's published [test keys](https://developers.cloudflare.com/turnstile/troubleshooting/testing/). Check that production does not.

## 5. Before saying done

Call the endpoint directly (for example with `curl`), only on the user's own site and with small numbers:

- [ ] Every public entry is listed with its layers; none is forgotten (old API versions, mobile endpoints, resend buttons).
- [ ] The normal request passes on the first try.
- [ ] No token, a made-up token, an expired token and a reused token are all refused by the server.
- [ ] A token from another hostname or action is refused.
- [ ] The per-IP and per-account limits each trigger, and a normal user is not blocked.
- [ ] Existing and non-existing accounts give the same text, status and similar time on login, reset and sign-up.
- [ ] A filled honeypot creates nothing and is logged.
- [ ] With the provider unreachable, the chosen behaviour happens.
- [ ] Keyboard-only use and phone width pass, and the fallback path works.
- [ ] Secrets exist only in the environment: none in the repo, bundle or logs, and no test keys in production.
- [ ] Blocked attempts and cost are visible somewhere, with an alert.

Report what was run and what was not.

## Not covered here

Sessions, password storage, input validation, security headers and a review of the whole repo: use `secure-code`. For the walk-through in a real browser use `browser-qa`, and never solve a challenge or sign in for the user.
