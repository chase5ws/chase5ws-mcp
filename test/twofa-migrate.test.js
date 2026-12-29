import { test } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const home = fs.mkdtempSync(path.join(os.tmpdir(), "easy-2fa-mig-"));
process.env.EASY_MCP_HOME = home;
delete process.env.TOTP_KEY; delete process.env.WEB_PASSWORD;
const oauth = await import("../src/web/oauth.js");
const { hotp } = await import("../src/web/totp.js");

test("2FA sealed with an old key is unreadable until TOTP_KEY holds it, then it is moved to the new key; an unreadable 2FA can be set up again", () => {
  const { secret } = oauth.twofaSetup();
  const step = Math.floor(Date.now() / 30_000);
  oauth.twofaConfirm(hotp(secret, step));
  const oldKey = fs.readFileSync(path.join(home, "web-secret"), "utf8");
  fs.writeFileSync(path.join(home, "web-secret"), crypto.randomBytes(32).toString("base64url"));
  assert.equal(oauth.twofaUsable(), false);
  assert.equal(oauth.twofaStatus().unreadable, true);
  process.env.TOTP_KEY = oldKey;
  assert.equal(oauth.twofaUsable(), true);
  delete process.env.TOTP_KEY;
  assert.equal(oauth.twofaUsable(), true);
  assert.equal(oauth.twofaStatus().unreadable, false);

  fs.writeFileSync(path.join(home, "web-secret"), crypto.randomBytes(32).toString("base64url"));
  assert.equal(oauth.twofaUsable(), false);
  const again = oauth.twofaSetup();
  assert.notEqual(again.secret, secret);
  oauth.twofaConfirm(hotp(again.secret, step));
  assert.equal(oauth.twofaUsable(), true);
});
