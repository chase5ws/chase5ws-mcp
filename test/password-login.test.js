import { test } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import path from "node:path";
import { tempProject } from "./helpers.js";

process.env.OAUTH_FILE = path.join(tempProject(), "oauth.json");
process.env.TOTP_KEY = "k";
process.env.DISCORD_CLIENT_ID = "cid";
process.env.DISCORD_CLIENT_SECRET = "sec";
process.env.DISCORD_USER_ID = "1";
delete process.env.LEGACY_DISCORD_LOGIN;
const o = await import("../src/web/oauth.js");
const signin = await import("../src/web/signin.js");

const CB = "https://claude.ai/api/mcp/auth_callback";
const challenge = () => crypto.createHash("sha256").update(crypto.randomBytes(32).toString("base64url")).digest("base64url");

test("Discord 登入預設停用，即使 DISCORD_* 變數都在", () => {
  assert.equal(signin.discordOn(), false);
});

test("連接器授權只靠帳號密碼：不用 2FA、錯 5 次鎖定", () => {
  const client = o.registerClient({ redirect_uris: [CB], client_name: "Claude" });
  const q = { client_id: client.client_id, redirect_uri: CB, response_type: "code", code_challenge: challenge(), code_challenge_method: "S256", state: "s" };
  assert.doesNotMatch(o.signInPage(o.checkAuthorize(q)), /name="code"/);
  const creds = { user: "me", pass: "pw", ip: "1.1.1.1" };
  const back = new URL(o.approve({ ...q, username: "me", password: "pw" }, creds));
  assert.ok(back.searchParams.get("code"));
  assert.throws(() => o.approve({ ...q, username: "me", password: "bad" }, creds), /帳號或密碼不對/);
  for (let i = 0; i < 5; i++) assert.throws(() => o.approve({ ...q, username: "me", password: "bad" }, { ...creds, ip: "2.2.2.2" }));
  assert.throws(() => o.approve({ ...q, username: "me", password: "pw" }, { ...creds, ip: "2.2.2.2" }), /錯太多次/);
});
