import { test } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import path from "node:path";
import { tempProject } from "./helpers.js";

process.env.OAUTH_FILE = path.join(tempProject(), "oauth.json");
process.env.TOTP_KEY = "k";
delete process.env.PUBLIC_URL;
const o = await import("../src/web/oauth.js");

const CB = "https://claude.ai/api/mcp/auth_callback";
const pkce = () => { const v = crypto.randomBytes(32).toString("base64url"); return { v, c: crypto.createHash("sha256").update(v).digest("base64url") }; };

test("metadata advertises iss support", () => {
  assert.equal(o.authServerMetadata("https://h").authorization_response_iss_parameter_supported, true);
});

test("DCR application_type: default web, native accepted, junk rejected", () => {
  assert.equal(o.registerClient({ client_name: "A", redirect_uris: [CB] }).application_type, "web");
  assert.equal(o.registerClient({ client_name: "N", redirect_uris: ["http://localhost:5/cb"], application_type: "native" }).application_type, "native");
  assert.throws(() => o.registerClient({ redirect_uris: [CB], application_type: "desktop" }), /application_type/);
});

test("code redirect carries iss; credentials are bound to the issuer", () => {
  const cl = o.registerClient({ client_name: "A", redirect_uris: [CB] });
  const { v, c } = pkce();
  const q = { client_id: cl.client_id, redirect_uri: CB, response_type: "code", code_challenge: c, code_challenge_method: "S256", state: "st" };
  const url = new URL(o.issueCode(o.checkAuthorize(q)));
  assert.equal(url.searchParams.get("iss"), o.currentIssuer());
  assert.equal(url.searchParams.get("state"), "st");
  const tok = o.token({ grant_type: "authorization_code", code: url.searchParams.get("code"), client_id: cl.client_id, redirect_uri: CB, code_verifier: v });
  assert.ok(o.accessAllowed(tok.access_token));

  process.env.PUBLIC_URL = "https://other.example";
  try {
    assert.ok(!o.accessAllowed(tok.access_token));
    assert.throws(() => o.token({ grant_type: "refresh_token", refresh_token: tok.refresh_token, client_id: cl.client_id }), /invalid|expired/);
    assert.throws(() => o.checkAuthorize(q), /issuer/);
  } finally { delete process.env.PUBLIC_URL; }
  assert.ok(o.accessAllowed(tok.access_token));
});
