# Interfaces and contracts

Load when designing or changing an API, event, file format or module interface that someone else uses.

## Principles

- **Everything visible becomes a promise.** With enough users, somebody depends on the order of a list, the text of an error, or a bug. Show only what you want to keep.
- **Start from the consumer's job.** What must the caller display or decide? A database row sent out as an answer ties every caller to your tables.
- **One source of truth.** One file that machines can check (OpenAPI for HTTP, AsyncAPI for events, Protocol Buffers for RPC, JSON Schema for single payloads). Types, test data and documentation come from it. Four hand-written copies will differ within a month.
- If both sides are in one program and always change in one commit, a shared type is enough.

## Work order

1. Name the consumers, the owner, and who approves changes.
2. For each consumer list the needed fields and actions, and which errors it treats differently.
3. Write the smallest contract. For every field: type, required or not, meaning of *missing*, *empty* and *null*, unit, time zone, allowed values. For every operation: errors, limits, whether it may be repeated.
4. Get the agreement of both sides, then generate types and sample answers. Now both sides can build at the same time.
5. Check the provider's **real serialised answers** against the contract: success, each documented error, empty list, null fields, test mode. A type cast in code proves nothing about the data that leaves the program.
6. Join both sides only when both pass against the same file.

A change goes contract first, code second. The other way round only records what already happened.

## HTTP rules

- Plural nouns: `GET /orders`, `POST /orders`, `GET /orders/{id}`, `PATCH /orders/{id}`. An action that is not create, read, update or delete: `POST /orders/{id}/cancel`.
- One naming style for all fields; follow the existing one. Ids are text and not to be interpreted: large numbers lose digits in JavaScript. Money: smallest unit as an integer plus currency. Times: ISO 8601 with offset.
- Separate input from output. The input never has fields that the server decides.
- Status: 200, 201 with the address of the new object, 202 accepted for later, 204 no content · 400 unreadable, 401 not signed in, 403 not allowed, 404 not there, 409 conflict, 422 readable but not valid, 429 too many with `Retry-After` · 500 our fault, 503 try later. Never 200 with an error inside.
- One error shape everywhere:

```json
{
  "error": {
    "code": "INVALID_INPUT",
    "message": "The request has invalid fields.",
    "fields": [{ "field": "email", "code": "FORMAT" }],
    "requestId": "r-7f3a"
  }
}
```

Programs decide on `code`, never on `message`. The set of codes is part of the contract.

- Every list has a page limit from the first day, with a server maximum and a stable order (add the id as last sort key).

| Paging | Use | Weak point |
|---|---|---|
| Page number | small lists, people jump to pages | slow far back, items shift while paging |
| Cursor | feeds, large or changing data, public APIs | no jumping; the cursor stays opaque |

- Two people edit one object: send a version with the object, require it on update, answer 409 when it is old.
- Work longer than a few seconds: 202 with an address where the state can be read.

## Safe repeats (idempotency)

Networks repeat requests, most often when something is already failing. For every action with an effect, either support a key or write "not safe to repeat".

1. **The key stands for the intention**: made once by the caller, used again on each retry; or derived from a fixed id (`charge:order-81`). A key made new for each try, or containing the time, protects nothing. `user + amount` merges two real purchases.
2. **Claim it in one step.** Insert the key into a table with a unique constraint **before** the effect. "Look, then insert" lets two requests through.
3. **Store a hash of the request.** Same key with different content → 422.
4. **Second request while the first runs**: answer 409, or 202 with a state address. Never let it through because the first "seems stuck".
5. **Store the final result**, also a final refusal, and replay it. After a timeout the state is unknown: leave it open and let a job ask the other side.
6. **Keep keys longer than the longest retry path**, including messages that are replayed by hand a week later.

```
insert (key, hash, "running")
  duplicate -> hash differs: 422 | running: 409 | finished: return the stored answer
do the effect
  clear result  -> store it, return it
  timeout       -> leave "running", the check job settles it
```

If the effect is in the same database, do key and effect in one transaction; then the open state cannot happen.

## Events

Name them as facts in the past (`order.paid`). Include: event id, time, version, id of the object, and the data most receivers need. Receivers ignore unknown fields, remember handled event ids, and do not rely on the order unless the channel guarantees it for that object. Failed messages go to a separate queue that someone watches, with a tested way to replay them.

## Versions

| Safe to add at any time | Breaks callers |
|---|---|
| optional input field, new operation | remove or rename a field, change type or unit |
| new output field (if callers ignore unknown ones) | make an optional input required, tighten a check |
| | new value in an output list of values, if callers handle each value |
| | change a default, sort order or error code |

- Extend rather than fork. Change meaning → new field, and the old one stays until nobody reads it.
- A new version only for a break that cannot be avoided. At most two at once, both with an end date plan.
- In HTTP the number in the path (`/v2/`) is the easiest to see, route and test.
- Announce the end: `Deprecation` header with a date as `@` plus Unix seconds (RFC 9745), `Sunset` header with an HTTP date that is not earlier (RFC 8594), written guide, direct message to known users. After the end answer 410. Give outside users months, not weeks.

## Before the contract is done

- [ ] One file is named as the source, with an owner
- [ ] Missing, empty and null are explained for each optional field
- [ ] Each operation lists its errors, limits and whether it may be repeated
- [ ] Lists are limited and have a stable order
- [ ] Real answers, including errors, were checked against the file
- [ ] The change is additive, or there is a version and an end plan
