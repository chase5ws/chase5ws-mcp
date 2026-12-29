import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const home = fs.mkdtempSync(path.join(os.tmpdir(), "guard-home-"));
process.env.EASY_MCP_HOME = home;
process.env.PASSKEY_FILE = path.join(home, "passkeys.json");
process.env.TOTP_FILE = path.join(home, "totp.json");
process.env.WEB_PASSWORD = "pw-for-test";
const passkey = await import("../src/web/passkey.js");
const totp = await import("../src/web/totp.js");

const quiet = (fn) => { const o = console.error; console.error = () => {}; try { return fn(); } finally { console.error = o; } };
const reset = () => { for (const n of fs.readdirSync(home)) fs.rmSync(path.join(home, n), { recursive: true, force: true }); };
const corrupts = (name) => fs.readdirSync(home).filter((n) => n.startsWith(`${name}.corrupt-`));

test("passkey: 沒檔案 = 還沒設定，第一次可註冊", () => {
  reset();
  assert.equal(passkey.hasPasskeys(), false);
});

test("passkey: 檔案壞掉要拒絕，不能當成沒設定而放行重新註冊", () => {
  reset();
  fs.writeFileSync(process.env.PASSKEY_FILE, "{broken");
  assert.throws(() => quiet(() => passkey.hasPasskeys()), (e) => e.status === 503 && /壞掉/.test(e.message));
  assert.equal(corrupts("passkeys.json").length, 1);
  assert.throws(() => passkey.hasPasskeys(), (e) => e.status === 503 && /先前壞掉/.test(e.message));
  assert.throws(() => passkey.registrationOptions({ rpId: "x.test" }), (e) => e.status === 503);
  assert.throws(() => passkey.authenticationOptions({ rpId: "x.test" }), (e) => e.status === 503);
});

test("passkey: 形狀不對（keys 不是陣列）也算壞掉", () => {
  reset();
  fs.writeFileSync(process.env.PASSKEY_FILE, JSON.stringify({ keys: "oops" }));
  assert.throws(() => quiet(() => passkey.hasPasskeys()), (e) => e.status === 503);
});

test("passkey: 曾經存過的檔案不見了也要拒絕", () => {
  reset();
  fs.writeFileSync(process.env.PASSKEY_FILE, JSON.stringify({ keys: [{ id: "a", name: "n", created: 1, used: null }] }));
  fs.writeFileSync(`${process.env.PASSKEY_FILE}.seen`, "");
  assert.equal(passkey.hasPasskeys(), true);
  fs.rmSync(process.env.PASSKEY_FILE);
  assert.throws(() => passkey.hasPasskeys(), (e) => e.status === 503 && /不見了/.test(e.message));
});

test("passkey: 正常移除最後一把後仍是「已設定過」的空檔，不會被當成損毀", () => {
  reset();
  fs.writeFileSync(process.env.PASSKEY_FILE, JSON.stringify({ keys: [{ id: "a", name: "n", created: 1, used: null }] }));
  passkey.removePasskey("a");
  assert.equal(passkey.hasPasskeys(), false);
  assert.ok(fs.existsSync(`${process.env.PASSKEY_FILE}.seen`));
});

test("totp: 沒檔案回空清單", () => {
  reset();
  assert.deepEqual(totp.listCodes().items, []);
});

test("totp: 檔案壞掉要拒絕，不能回空清單再讓新增蓋掉", () => {
  reset();
  fs.writeFileSync(process.env.TOTP_FILE, "not json");
  assert.throws(() => quiet(() => totp.listCodes()), (e) => e.status === 503 && /壞掉/.test(e.message));
  assert.equal(corrupts("totp.json").length, 1);
  assert.throws(() => totp.addCode({ url: "JBSWY3DPEHPK3PXP", name: "x" }), (e) => e.status === 503);
  assert.equal(fs.existsSync(process.env.TOTP_FILE), false);
});

test("totp: 曾經存過的檔案不見了要拒絕，正常新增後可讀", () => {
  reset();
  totp.addCode({ url: "JBSWY3DPEHPK3PXP", name: "x" });
  assert.equal(totp.listCodes().items.length, 1);
  fs.rmSync(process.env.TOTP_FILE);
  assert.throws(() => totp.listCodes(), (e) => e.status === 503 && /不見了/.test(e.message));
});

test("passkey & totp: 照復原步驟還原備份或移走 .corrupt-* 與 .seen 後可恢復使用，日誌含步驟且錯誤不洩漏路徑", () => {
  reset();
  const logs = [];
  const origErr = console.error;
  console.error = (...a) => logs.push(a.join(" "));
  try {
    const pkBackup = JSON.stringify({ keys: [{ id: "k1", name: "mac", created: 1, used: null }] });
    fs.writeFileSync(process.env.PASSKEY_FILE, pkBackup);
    fs.writeFileSync(`${process.env.PASSKEY_FILE}.seen`, "");
    fs.writeFileSync(process.env.PASSKEY_FILE, "{broken");
    assert.throws(
      () => passkey.hasPasskeys(),
      (e) => e.status === 503 && !e.message.includes(home) && !e.message.includes("/"),
    );
    assert.ok(logs.some((l) => /備份/.test(l) && /\.corrupt-\*/.test(l) && /\.seen/.test(l) && /2FA/.test(l) && /Passkey/.test(l) && /重設/.test(l)));

    fs.writeFileSync(process.env.PASSKEY_FILE, pkBackup);
    for (const n of corrupts("passkeys.json")) fs.rmSync(path.join(home, n));
    assert.equal(passkey.hasPasskeys(), true);
    assert.ok(passkey.authenticationOptions({ rpId: "x.test" }).challenge);

    fs.writeFileSync(process.env.PASSKEY_FILE, "{broken2");
    assert.throws(() => passkey.hasPasskeys(), (e) => e.status === 503);
    for (const n of corrupts("passkeys.json")) fs.rmSync(path.join(home, n));
    assert.throws(
      () => passkey.hasPasskeys(),
      (e) => e.status === 503 && /不見了/.test(e.message) && !e.message.includes(home) && !e.message.includes("/"),
    );
    fs.rmSync(`${process.env.PASSKEY_FILE}.seen`);
    assert.equal(passkey.hasPasskeys(), false);
    assert.ok(passkey.registrationOptions({ rpId: "x.test" }).challenge);

    totp.addCode({ url: "JBSWY3DPEHPK3PXP", name: "orig" });
    const totpBackup = fs.readFileSync(process.env.TOTP_FILE, "utf8");
    fs.writeFileSync(process.env.TOTP_FILE, "{broken");
    assert.throws(
      () => totp.listCodes(),
      (e) => e.status === 503 && !e.message.includes(home) && !e.message.includes("/"),
    );
    fs.writeFileSync(process.env.TOTP_FILE, totpBackup);
    for (const n of corrupts("totp.json")) fs.rmSync(path.join(home, n));
    assert.equal(totp.listCodes().items.length, 1);

    fs.writeFileSync(process.env.TOTP_FILE, "{broken2");
    assert.throws(() => totp.listCodes(), (e) => e.status === 503);
    for (const n of corrupts("totp.json")) fs.rmSync(path.join(home, n));
    assert.throws(() => totp.listCodes(), (e) => e.status === 503 && /不見了/.test(e.message));
    fs.rmSync(`${process.env.TOTP_FILE}.seen`);
    assert.deepEqual(totp.listCodes().items, []);
    totp.addCode({ url: "JBSWY3DPEHPK3PXP", name: "recreated" });
    assert.equal(totp.listCodes().items.length, 1);
  } finally {
    console.error = origErr;
  }
});
