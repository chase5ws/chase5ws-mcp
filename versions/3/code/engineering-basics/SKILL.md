---
name: engineering-basics
description: >-
  工程基礎一頁速查：10 個設計模式、10 個 OOP 概念、SQL 實際執行順序、先單體痛了再拆
  微服務、JWT 簽章原理、5 種快取策略。使用者問設計模式、OOP、SQL 順序、要不要拆微服務、
  JWT、快取策略，或準備技術面試時使用。
---

# engineering-basics — one-page cheat sheet

Talk to the user in their own language.

Doing real work rather than looking a concept up (write SQL, speed up an endpoint, review a PR, design a schema)? Go straight to the Deeper skills table at the end.

## 10 design patterns

| Pattern | In one line |
|---|---|
| Singleton | One shared instance for the whole program (config, connection pool); beware it becoming a hard-to-test global. |
| Factory | A method decides which class to instantiate; callers only see the interface. |
| Builder | Assemble an object with many parameters step by step, then `build()`; replaces huge constructors. |
| Decorator | Wrap with the same interface to add behaviour (logging, caching) without changing the class. |
| Adapter | Convert an incompatible interface into the one the caller needs (legacy systems, third-party SDKs). |
| Proxy | Same-interface stand-in that controls access: lazy loading, permission checks, remote calls. |
| Facade | One simple entry point over a complex subsystem. |
| Observer | State changes notify every subscriber automatically (events, pub/sub). |
| Strategy | Swappable algorithms behind an interface, chosen at runtime (pricing, sorting). |
| Command | Wrap an action as an object so it can be queued, logged, undone / redone. |

## 10 OOP concepts

| Concept | In one line |
|---|---|
| Class | Blueprint of an object: data and behaviour. |
| Object | An instance of a class with its own state. |
| Encapsulation | Hide data behind methods; protect invariants. |
| Abstraction | Expose what, hide how. |
| Inheritance | Subclass reuses parent data and behaviour; prefer composition when you can. |
| Polymorphism | One call does different things depending on the actual type. |
| Interface | A contract of method signatures; any implementation can be swapped in. |
| Composition | Build behaviour from contained objects (has-a); more flexible than inheritance (is-a). |
| Override / Overload | Override: subclass replaces a parent method. Overload: same name, different parameters. |
| SOLID | Single responsibility, open/closed, Liskov substitution, interface segregation, dependency inversion. |

## SQL logical execution order

Written as `SELECT … FROM … WHERE …`; the database evaluates:

```
FROM（含 JOIN）→ WHERE → GROUP BY → HAVING → SELECT → ORDER BY → LIMIT
```

So:
- `WHERE` can't use `SELECT` aliases or aggregates (use `HAVING`).
- `ORDER BY` runs after `SELECT`, so it can use aliases.
- Filtering in `WHERE` is cheaper than in `HAVING`.

## Monolith vs microservices: monolith first, split when it hurts

- Start with a monolith: one repo, one deploy, one database; fastest to change.
- Draw module boundaries in code early (modular monolith) so a later split is possible.
- Split only for real pain: one part must scale independently, teams block each other's deploys, a part needs a different stack or release cadence.
- Cost of splitting: network calls fail, distributed transactions, data consistency, monitoring/tracing, deploy and ops cost all go up.
- Split one piece at a time (strangler pattern), never a big-bang rewrite.

## How JWT signatures work

- Format: `base64url(header).base64url(payload).base64url(signature)`.
- Signature = keyed value over `header.payload`: HS256 = HMAC-SHA256 with a shared secret; RS256 / ES256 = sign with a private key, verify with the public key.
- The server recomputes and compares the signature: equal means unmodified and self-issued; no database lookup (stateless).
- The payload is only base64-encoded, not encrypted; anyone can read it. No passwords or secrets in it.
- Always verify: signature, `exp`, an `alg` allowlist (reject `none`), `iss` / `aud`.
- Downside: can't be recalled once issued; logout / revocation needs short-lived access tokens + refresh tokens, or a denylist.

## 5 caching strategies

| Strategy | Read / write path | Fits |
|---|---|---|
| Cache-aside (lazy loading) | Read: cache, on miss read DB and fill cache. Write: write DB, delete cache entry | Most common; read-heavy |
| Write-through | Write cache and DB together; return when both succeed | Cache and DB must agree |
| Write-back (write-behind) | Write cache only; flush to DB asynchronously in batches | Heavy writes; data lost if the cache dies |
| Write-around | Write DB only; cache on read | Data rarely read after writing |
| Refresh-ahead | Reload entries shortly before they expire | Hot, predictable data; avoids expiry stampedes |

## Going further

| Need | What to do |
|---|---|
| New module, or code with variants | `oop-design` |
| Full SA/SD/OOP document | `tech-doc` |
| Git, tests, pushing code | `coding` |
| Public login, sign-up or form | `bot-protection` |
| Real SQL query | Write it for the user's engine, run it on a small known data set, and check the query plan before and after |
| Tables, keys, indexes | 3NF first; index every foreign key and the columns you filter or sort by; reversible migrations |
| Something is measurably slow | Measure (p95, load time), change one thing, measure again |
