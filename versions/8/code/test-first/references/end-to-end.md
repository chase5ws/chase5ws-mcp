# End-to-end and browser tests

Load before writing automated tests that go through the real interface. For looking at a page yourself, once, use `browser-qa`.

## Choose few

Write one for each flow whose failure would stop the business or lose data: sign in, main create or save action, pay, and one "not allowed" case. Rules, error texts and variants belong in unit and integration tests. A good question: "If this broke on a Friday night, would we get up?"

## Check the target first

These tests create, change and delete real things. Before the first run that writes:

- Confirm the address the test **really** uses, after redirects. A name like `staging` or a variable called `TEST` proves nothing.
- Confirm that payment, email, messages and other outside services are stubbed or in the provider's test mode.
- Use accounts and data made for tests. Never a real customer's.
- Cannot confirm it? Stop before the first write, and run against a local copy with test data.

It is worth letting the test refuse to run by itself:

```ts
import { test } from "@playwright/test";

test.beforeEach(({ baseURL }) => {
  const host = new URL(baseURL ?? "").hostname;
  if (!["localhost", "127.0.0.1"].includes(host)) {
    throw new Error(`Refusing to run writing tests against ${host}`);
  }
});
```

## Write it like a user

- Find elements the way a person does: role and visible name, then label, then text. Use a test id when there is no stable name. Avoid CSS classes and long paths; they change with every restyle.
- Check what the user sees at the end, and for a save also that it is still there after a reload. A success message alone can lie.
- Create data through the API or database where you can, and use the interface only for the part under test. It is faster and fails for fewer reasons.
- Give each test its own data with a unique name, so that tests can run at the same time.
- Log in once, save the session, reuse it. Keep one separate test for logging in. Do not commit the saved session file.

```ts
import { test, expect } from "@playwright/test";

test("a new note is still there after a reload", async ({ page }) => {
  const title = `note ${crypto.randomUUID()}`;
  await page.goto("/notes");
  await page.getByRole("button", { name: "New note" }).click();
  await page.getByLabel("Title").fill(title);
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: title })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("listitem").filter({ hasText: title })).toBeVisible();
});
```

## Waiting

Wait for the thing you need, never for an amount of time.

| Instead of | Use |
|---|---|
| A fixed sleep | An assertion that repeats until true, with a time limit |
| Waiting for "network idle" | The element or text that shows the page is ready; pages with polling never go idle |
| Reading a count once and comparing it | An assertion that repeats on the count |
| Starting to wait for a response after the click | Start waiting before the click, then click, then await |

## Retries

A retry in CI may keep the team moving, but a test that passes only on the second try is a finding, not a pass. Report it as flaky with its name and look for the race (`root-cause`, flaky section). Quarantining is a last step: it needs a written reason, a link or owner, and the user's agreement, because the flow is unprotected from then on.

To see whether a test is stable, repeat it: `npx playwright test notes.spec.ts --repeat-each=20 --retries=0`.

## Evidence

- Keep a trace or screenshot for failures only.
- Traces, videos and screenshots can contain cookies, tokens and private data. Keep them local, and look through them before sharing.
- Report: flows covered, browser and screen size used, result per flow, flaky ones by name, and flows **not** covered.
