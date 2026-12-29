import crypto from "node:crypto";
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const home = fs.mkdtempSync(path.join(os.tmpdir(), "oauth-cache-"));
process.env.EASY_MCP_HOME = home;
process.env.OAUTH_FILE = path.join(home, "oauth.json");
process.env.WEB_PASSWORD = "pw-for-test";
process.env.LOGIN_2FA = "off";
const oauth = await import("../src/web/oauth.js");

function seed() {
  const now = Date.now();
  const sha = (s) => crypto.createHash("sha256").update(s).digest("hex");
  const db = { twofa: null, clients: {}, codes: {}, grants: { g1: { client_id: "c", client_name: "c", created: now, last_used: now } }, allowedRedirects: [], blocked: [], unknown: [],
    tokens: { [sha("good-token")]: { type: "access", grant: "g1", client_id: "c", exp: now + 3600_000 } } };
  fs.writeFileSync(process.env.OAUTH_FILE, JSON.stringify(db, null, 2));
  return { sha };
}

function countReads(fn) {
  const orig = fs.readFileSync;
  let n = 0;
  fs.readFileSync = function (f, ...rest) { if (String(f) === process.env.OAUTH_FILE) n++; return orig.call(this, f, ...rest); };
  try { fn(); } finally { fs.readFileSync = orig; }
  return n;
}

test("同一個檔案版本只讀一次，連續驗證不重讀", () => {
  seed();
  assert.equal(oauth.accessAllowed("good-token"), true);
  const reads = countReads(() => { for (let i = 0; i < 200; i++) assert.equal(oauth.accessAllowed("good-token"), true); });
  assert.equal(reads, 0);
});

test("外部程序改檔（撤銷）後下一次驗證立刻失敗", () => {
  const { sha } = seed();
  assert.equal(oauth.accessAllowed("good-token"), true);
  const db = JSON.parse(fs.readFileSync(process.env.OAUTH_FILE, "utf8"));
  delete db.tokens[sha("good-token")];
  fs.writeFileSync(`${process.env.OAUTH_FILE}.x`, JSON.stringify(db, null, 2));
  fs.renameSync(`${process.env.OAUTH_FILE}.x`, process.env.OAUTH_FILE);
  assert.equal(oauth.accessAllowed("good-token"), false);
});

test("程序內撤銷（removeGrant）立刻生效", () => {
  seed();
  assert.equal(oauth.accessAllowed("good-token"), true);
  oauth.removeGrant("g1");
  assert.equal(oauth.accessAllowed("good-token"), false);
});

test("過期以呼叫時間判斷，不會被快取留住", () => {
  seed();
  assert.equal(oauth.accessAllowed("good-token"), true);
  assert.equal(oauth.accessAllowed("good-token", Date.now() + 2 * 3600_000), false);
});

test("檔案被刪掉或壞掉後拒絕，不會用舊快取放行", () => {
  seed();
  assert.equal(oauth.accessAllowed("good-token"), true);
  fs.writeFileSync(process.env.OAUTH_FILE, "{broken");
  const o = console.error; console.error = () => {};
  try { assert.equal(oauth.accessAllowed("good-token"), false); } finally { console.error = o; }
});

test("last_used 更新仍會寫檔，且不會把剛撤銷的 grant 寫回來", () => {
  const { sha } = seed();
  const db = JSON.parse(fs.readFileSync(process.env.OAUTH_FILE, "utf8"));
  db.grants.g1.last_used = 1;
  fs.writeFileSync(process.env.OAUTH_FILE, JSON.stringify(db));
  assert.equal(oauth.accessAllowed("good-token"), true);
  assert.ok(JSON.parse(fs.readFileSync(process.env.OAUTH_FILE, "utf8")).grants.g1.last_used > 1);
  db.grants.g1.last_used = 1;
  fs.writeFileSync(process.env.OAUTH_FILE, JSON.stringify(db));
  assert.equal(oauth.accessAllowed("good-token"), true);
  oauth.removeGrant("g1");
  assert.equal(oauth.accessAllowed("good-token"), false);
  assert.equal(JSON.parse(fs.readFileSync(process.env.OAUTH_FILE, "utf8")).grants.g1, undefined);
  assert.ok(sha);
});
