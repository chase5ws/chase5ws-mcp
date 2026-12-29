import crypto from "node:crypto";
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { tempProject } from "./helpers.js";

process.env.TOTP_FILE = path.join(tempProject(), "totp.json");
const t = await import("../src/web/totp.js");

test("RFC 6238 test vectors", () => {
  const e = { secret: "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ", digits: 8, period: 30, algorithm: "SHA1" };
  assert.equal(t.totp(e, 59_000).code, "94287082");
  assert.equal(t.totp(e, 1111111109_000).code, "07081804");
  assert.equal(t.totp(e, 59_000).remaining, 1);
});

test("otpauth URLs parse, bad input is refused", () => {
  const e = t.parseOtp("otpauth://totp/GitHub:chase?secret=JBSWY3DPEHPK3PXP&issuer=GitHub");
  assert.equal(e.name, "GitHub · chase");
  assert.equal(e.digits, 6);
  assert.throws(() => t.parseOtp("otpauth://hotp/x?secret=JBSWY3DPEHPK3PXP"), /totp/);
  assert.throws(() => t.parseOtp("not base32!"), /Base32/);
});

test("codes are stored encrypted and the list has no secrets", () => {
  process.env.TOTP_KEY = "test-key";
  const a = t.addCode({ url: "JBSWY3DPEHPK3PXP", name: "測試" });
  assert.match(a.code, /^\d{6}$/);
  assert.throws(() => t.addCode({ url: "JBSWY3DPEHPK3PXP" }), /已經存過/);
  const raw = fs.readFileSync(t.totpFile(), "utf8");
  assert.doesNotMatch(raw, /JBSWY3DPEHPK3PXP/);
  const l = t.listCodes();
  assert.equal(l.encrypted, true);
  assert.equal(l.items.length, 1);
  assert.equal(l.items[0].secret, undefined);
  t.renameCode(a.id, "新名字");
  assert.equal(t.listCodes().items[0].name, "新名字");
  t.removeCode(a.id);
  assert.equal(t.listCodes().items.length, 0);
});

test("a file encrypted with the old WEB_PASSWORD is moved to the auto key once TOTP_KEY is set, then TOTP_KEY can go", () => {
  const old = (list, key) => {
    const salt = crypto.randomBytes(16), iv = crypto.randomBytes(12);
    const c = crypto.createCipheriv("aes-256-gcm", crypto.scryptSync(key, salt, 32), iv);
    const data = Buffer.concat([c.update(JSON.stringify(list)), c.final()]);
    return JSON.stringify({ enc: "aes-256-gcm", salt: salt.toString("base64"), iv: iv.toString("base64"), tag: c.getAuthTag().toString("base64"), data: data.toString("base64") });
  };
  const entry = t.parseOtp("JBSWY3DPEHPK3PXP", "舊的");
  fs.writeFileSync(t.totpFile(), old([{ ...entry, id: "old1" }], "old-password"));
  delete process.env.TOTP_KEY; delete process.env.WEB_PASSWORD;
  assert.throws(() => t.listCodes(), /TOTP_KEY/);
  process.env.TOTP_KEY = "old-password";
  assert.equal(t.listCodes().items[0].name, "舊的");
  delete process.env.TOTP_KEY;
  assert.equal(t.listCodes().items[0].name, "舊的");
  t.removeCode("old1");
  process.env.TOTP_KEY = "test-key";
});

function migrationUrl(accounts, batch = { size: 1, index: 0 }) {
  const varint = (n) => { const out = []; do { let b = n % 128; n = Math.floor(n / 128); if (n) b |= 128; out.push(b); } while (n); return Buffer.from(out); };
  const bytes = (field, buf) => Buffer.concat([varint(field * 8 + 2), varint(buf.length), buf]);
  const num = (field, n) => Buffer.concat([varint(field * 8), varint(n)]);
  const params = accounts.map((a) => bytes(1, Buffer.concat([bytes(1, t.base32Decode(a.secret)), bytes(2, Buffer.from(a.name)), bytes(3, Buffer.from(a.issuer || "")),
    num(4, a.algorithm ?? 1), num(5, a.digits ?? 1), num(6, a.type ?? 2)])));
  const data = Buffer.concat([...params, num(2, 1), num(3, batch.size), num(4, batch.index), num(5, 12345)]);
  return `otpauth-migration://offline?data=${encodeURIComponent(data.toString("base64"))}`;
}

test("Google Authenticator export links add every account in them", () => {
  const url = migrationUrl([
    { secret: "JBSWY3DPEHPK3PXP", name: "GitHub:chase", issuer: "GitHub" },
    { secret: "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ", name: "me@example.com", issuer: "Google", digits: 2, algorithm: 2 },
    { secret: "MFRGGZDFMZTWQ2LK", name: "old", issuer: "Bank", type: 1 },
  ], { size: 3, index: 1 });
  const p = t.parseMigration(url);
  assert.deepEqual(p.batch, { size: 3, index: 1 });
  assert.equal(p.entries.length, 2);
  assert.equal(p.entries[0].secret, "JBSWY3DPEHPK3PXP");
  assert.equal(p.entries[0].name, "GitHub · chase");
  assert.equal(p.entries[1].digits, 8);
  assert.equal(p.entries[1].algorithm, "SHA256");
  assert.match(p.skipped[0].reason, /HOTP/);
  assert.equal(t.base32Encode(t.base32Decode("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ")), "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");

  process.env.TOTP_KEY = "test-key";
  const r = t.addCodes({ url });
  assert.equal(r.added.length, 2);
  assert.equal(r.added[0].secret, undefined, "no secrets go back to the page");
  assert.equal(t.addCodes({ url }).added.length, 0, "scanning the same QR code twice adds nothing");
  assert.equal(t.addCodes({ url: "otpauth://totp/X:y?secret=MFRGGZDFMZTWQ2LK" }).added.length, 1, "plain links still work");
  assert.throws(() => t.parseMigration("otpauth-migration://offline?data=%%%"), /匯出|資料/);
  for (const x of t.listCodes().items) t.removeCode(x.id);
});

test("groups: guessed on import, auto-grouped in order, saved from the page layout", () => {
  assert.equal(t.guessGroup({ issuer: "Google", account: "someone@hia.hcc.edu.tw" }), "工作", "company / school addresses go to 工作");
  assert.equal(t.guessGroup({ issuer: "Discord", account: "a@gmail.com" }), "社群");
  assert.equal(t.guessGroup({ issuer: "", account: "", name: "a@gmail.com-Bitunix" }), "加密貨幣");
  assert.equal(t.guessGroup({ issuer: "Appen", account: "a@gmail.com" }), "開發與工作", "the issuer wins over a gmail account");
  assert.equal(t.guessGroup({ issuer: "Google", account: "a@gmail.com" }), "信箱與帳號");
  assert.equal(t.guessGroup({ issuer: "Nowhere", account: "x" }), "");

  process.env.TOTP_KEY = "test-key";
  for (const x of t.listCodes().items) t.removeCode(x.id);
  const add = (issuer, secret) => t.addCode({ url: `otpauth://totp/${issuer}:a@gmail.com?secret=${secret}&issuer=${issuer}` });
  const a = add("Nowhere", "MFRGGZDFMZTWQ2LK"), b = add("Binance", "JBSWY3DPEHPK3PXP"), c = add("Discord", "GEZDGNBVGY3TQOJQ");
  assert.equal(b.group, "加密貨幣", "new codes get a group");
  t.updateCode(b.id, { group: "" }); t.updateCode(c.id, { group: "" });
  assert.equal(t.autoGroup().changed, 2);
  assert.deepEqual(t.listCodes().items.map((x) => x.group), ["加密貨幣", "社群", ""], "groups sorted, 未分類 last");

  const r = t.reorderCodes([{ id: a.id, group: "社群" }, { id: c.id, group: "社群" }]);
  assert.deepEqual(r.items.map((x) => [x.id, x.group]), [[a.id, "社群"], [c.id, "社群"], [b.id, "加密貨幣"]], "unlisted codes keep their place after");
  assert.equal(t.autoGroup().changed, 0);
  assert.deepEqual(t.listCodes().items.map((x) => x.group), ["社群", "社群", "加密貨幣"], "auto-group keeps the user's group order");
  for (const x of t.listCodes().items) t.removeCode(x.id);
});

test("codes are hidden, not deleted, from the page", () => {
  process.env.TOTP_KEY = "test-key";
  for (const x of t.listCodes().items) t.removeCode(x.id);
  const a = t.addCode({ url: "otpauth://totp/Hide:me?secret=JBSWY3DPEHPK3PXP&issuer=Hide" });
  assert.equal(a.hidden, false);
  assert.equal(t.updateCode(a.id, { hidden: true }).hidden, true);
  assert.equal(t.listCodes().items.length, 1, "still stored");
  assert.equal(t.updateCode(a.id, { hidden: false }).hidden, false);
  t.removeCode(a.id);
});

test("export carries every secret with name, group and hidden; import restores them and skips duplicates", () => {
  process.env.TOTP_KEY = "test-key";
  for (const x of t.listCodes().items) t.removeCode(x.id);
  const a = t.addCode({ url: "otpauth://totp/GitHub:chase?secret=JBSWY3DPEHPK3PXP&issuer=GitHub&digits=8&period=60&algorithm=SHA256", name: "我的 GitHub" });
  const b = t.addCode({ url: "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ", name: "只有金鑰" });
  t.updateCode(a.id, { group: "工作" });
  t.updateCode(b.id, { hidden: true });
  const doc = t.exportCodes();
  assert.equal(doc.format, "easy-2fa-export");
  assert.equal(doc.items.length, 2);
  assert.match(doc.items[0].url, /secret=JBSWY3DPEHPK3PXP/);
  assert.equal(JSON.stringify(t.listCodes()).includes("JBSWY3DPEHPK3PXP"), false);
  const before = new Map(t.listCodes().items.map((x) => [x.name, x]));
  for (const x of t.listCodes().items) t.removeCode(x.id);
  const r = t.importCodes(JSON.parse(JSON.stringify(doc)));
  assert.equal(r.added, 2);
  const after = new Map(t.listCodes().items.map((x) => [x.name, x]));
  assert.deepEqual([...after.keys()].sort(), [...before.keys()].sort());
  assert.equal(after.get("我的 GitHub").group, "工作");
  assert.equal(after.get("我的 GitHub").digits, 8);
  assert.equal(after.get("我的 GitHub").period, 60);
  assert.equal(after.get("只有金鑰").hidden, true);
  const again = t.importCodes(doc);
  assert.equal(again.added, 0);
  assert.equal(again.skipped.length, 2);
  assert.throws(() => t.importCodes({ items: [] }), /匯出檔/);
  assert.throws(() => t.importCodes({ format: "other", items: [{}] }), /匯出檔/);
  for (const x of t.listCodes().items) t.removeCode(x.id);
});
