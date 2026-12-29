import { test } from "node:test";
import assert from "node:assert/strict";
import { rateLimiter } from "../src/web/limits.js";
import { createWebServer, isAuthPath } from "../src/web/server.js";

test("isAuthPath covers login, oauth and discord sign-in", () => {
  assert.equal(isAuthPath("/login", "POST"), true);
  assert.equal(isAuthPath("/login", "GET"), false);
  assert.equal(isAuthPath("/oauth/token", "POST"), true);
  assert.equal(isAuthPath("/oauth/register", "POST"), true);
  assert.equal(isAuthPath("/oauth/authorize", "GET"), true);
  assert.equal(isAuthPath("/auth/discord/callback", "GET"), true);
  assert.equal(isAuthPath("/api/usage", "GET"), false);
  assert.equal(isAuthPath("/mcp", "POST"), false);
});

test("rateLimiter returns retry seconds once over the limit", () => {
  let t = 0;
  const limit = rateLimiter({ limit: 2, windowMs: 10_000, now: () => t });
  assert.equal(limit("a"), 0);
  assert.equal(limit("a"), 0);
  assert.equal(limit("a"), 10);
  assert.equal(limit("b"), 0);
  t = 10_000;
  assert.equal(limit("a"), 0);
});

test("login POST gets 429 per IP after AUTH_RATE_LIMIT requests", async () => {
  const prev = process.env.AUTH_RATE_LIMIT;
  process.env.AUTH_RATE_LIMIT = "3";
  const server = createWebServer({ user: "u", pass: "p" });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const codes = [];
    for (let i = 0; i < 4; i++) {
      const r = await fetch(`${base}/login`, { method: "POST", body: "username=x&password=y", headers: { "content-type": "application/x-www-form-urlencoded" }, redirect: "manual" });
      codes.push(r.status);
    }
    assert.equal(codes[3], 429);
    assert.ok(codes.slice(0, 3).every((c) => c !== 429));
    const health = await fetch(`${base}/health`);
    assert.equal(health.status, 200);
  } finally {
    server.close();
    if (prev === undefined) delete process.env.AUTH_RATE_LIMIT; else process.env.AUTH_RATE_LIMIT = prev;
  }
});
