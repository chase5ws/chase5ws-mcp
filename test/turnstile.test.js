import { test } from "node:test";
import assert from "node:assert/strict";
import { turnstileOk, turnstileWidget } from "../src/web/turnstile.js";

const ON = { TURNSTILE_SITE_KEY: "1x00000000000000000000AA", TURNSTILE_SECRET_KEY: "secret" };
const reply = (success) => async (url, opts) => {
  assert.equal(url, "https://challenges.cloudflare.com/turnstile/v0/siteverify");
  assert.equal(opts.body.get("secret"), "secret");
  return { json: async () => ({ success }) };
};

test("Turnstile: off without both keys; checks every answer with Cloudflare when on", async () => {
  assert.equal(turnstileWidget({}), "");
  assert.equal(turnstileWidget({ TURNSTILE_SITE_KEY: "x" }), "", "both keys needed");
  assert.equal(await turnstileOk("", "1.2.3.4", { env: {} }), true, "off = no check");
  assert.match(turnstileWidget(ON), /class="cf-turnstile" data-sitekey="1x00000000000000000000AA"/);
  assert.equal(await turnstileOk("tok", "1.2.3.4", { env: ON, fetchFn: reply(true) }), true);
  assert.equal(await turnstileOk("tok", "1.2.3.4", { env: ON, fetchFn: reply(false) }), false);
  assert.equal(await turnstileOk("", "1.2.3.4", { env: ON, fetchFn: reply(true) }), false, "no answer = fail");
  assert.equal(await turnstileOk("tok", "?", { env: ON, fetchFn: async () => { throw new Error("offline"); } }), false, "Cloudflare down = fail closed");
});
