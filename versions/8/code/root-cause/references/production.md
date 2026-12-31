# Live incidents, and logs that make the next one short

Load when real users are affected now, or when a cause cannot be found because the system does not say what it is doing.

## Part A. During an incident

Order: **reduce harm → keep evidence → find the cause → fix it properly.** It is the reverse of ordinary debugging because every minute costs something.

### 1. Size it (a few minutes)

- What do users see? Who and how many: everyone, one region, one customer, one version?
- Since when? Take it from the graphs or logs, not from the first complaint.
- Is data being lost, corrupted or exposed? If yes, stopping the writes or closing the access comes before everything else. For an exposure bring in the user and `secure-code` at once.

### 2. What changed shortly before?

Deploy, feature switch, configuration, migration, certificate or key that expired, a full disk, a quota, traffic, a provider's status page. Most incidents start with a change, so compare its time with the start time first.

### 3. Reduce the harm

Prefer steps that can be undone and are known to work:

1. switch off the feature
2. go back to the last good version
3. shed load, or add capacity
4. show a clear message instead of a broken page

Any of these acts on a live system. Propose one, with its effect and how to undo it, and wait for the user's go-ahead, unless they already gave it for this incident. Check before going back a version: has the database changed so that the old code no longer fits?

Do not try out ideas on the live system. Do not edit production data by hand without a backup, a tested statement that shows the affected rows first, and approval.

### 4. Keep the evidence

A restart often "fixes" it and destroys the proof. If users can bear it, first save the logs of the period, the version that is running, active queries, memory and thread state, queue length, and one failing request with its id. Leave secrets out of the notes.

### 5. Keep a timeline

```
14:02 error rate 0.2% -> 9% (dashboard)
13:58 version 2.4.1 released
14:10 proposed return to 2.4.0; approved 14:11
14:15 error rate 0.2%
Open: why 2.4.1 fails only for orders with two payments
```

Mark each line as observed or assumed. Give the user a short update at each change: effect now, what is being done, when the next update comes.

### 6. Afterwards

"The numbers are normal" means the harm has stopped, not that the cause is known. Reproduce outside production and go through the main method. Then write, without blaming a person: what happened, effect, timeline, cause, why it was not noticed earlier, and one to three actions, each with an owner. Useful actions make the mistake impossible or visible; "be more careful" is not an action.

## Part B. Make the system answer questions

### Start from the questions

Write two to four questions that someone will ask at night, for example "Which payments failed for good, and why?" and "Is the provider slower than usual?". Every signal you add must help to answer one. No question, no log.

| Signal | Answers | Note |
|---|---|---|
| Metric | Is something wrong, and how much? | Cheap; few fixed labels |
| Trace | Where did the time go? | Needed once a request crosses services |
| Log | What happened in this one case? | Costs grow with traffic |

### Logs

- One event, one line, with a fixed name and separate fields, so it can be searched: `{"event":"payment_failed","order_id":"118","provider":"acme","code":"timeout","attempt":3,"request_id":"r-91"}`. Not a sentence with values glued in.
- Create a request id at the entrance, attach it to every line, and pass it on in headers and queue messages. Without it, lines of parallel requests cannot be separated.
- If a scheduler, a web call and a manual command can start the same job, record which one did, at the start of the run.
- Levels: `error` someone may have to act; `warn` went wrong but was handled; `info` a business event; `debug` off in production.
- Log an error once, where it is handled, with the original error and its stack. Logging and rethrowing at each level turns one failure into five.
- Never log passwords, tokens, keys, full request bodies or more personal data than needed. Choose the fields to include; do not try to list those to leave out.

### Metrics

- For each endpoint and each outside service: number of requests, failures, and duration.
- For each queue, pool or disk: how full, how much is waiting, errors.
- Duration as percentiles (p50, p95, p99). An average hides the slow one in a hundred.
- Labels only from small fixed sets: route pattern, status class, provider. A user id, full address or error text as a label creates a new series for each value and can bring down the metrics system. Those belong in logs.

### Alerts

- Alert on what users feel (error rate, slowness, age of the oldest job), not on a cause such as processor load.
- Each alert has a threshold, a duration and an action. If the answer is always "ignore it", delete it.
- Two levels are enough: act now, or act this week.
- Attach three lines: what it means, what to check first, whom to ask.

### Prove that it works

Cause a failure in a test environment and find it **using only the logs and metrics**, without reading the code. If you cannot, the next incident will be as slow as the last. Also look at the real output for missing ids, `[object Object]` and private data, and fire each new alert once.
