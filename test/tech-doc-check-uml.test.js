import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const script = "skills/docs/tech-doc/scripts/check_uml.py";
const fixtures = "test/fixtures/tech-doc-uml";
const hasPython = spawnSync("python3", ["--version"]).status === 0;
const run = (...args) => spawnSync("python3", [script, ...args], { encoding: "utf8" });

test("check_uml passes matching sequence calls and skips returns and state diagrams", { skip: !hasPython }, () => {
  const r = run(fixtures);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /messages 2, problems 0/);
});

test("reverse: check_uml catches a missing operation, wrong arg count, forbidden terms and placeholders", { skip: !hasPython }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "uml-"));
  fs.copyFileSync(path.join(fixtures, "cd.puml"), path.join(dir, "cd.puml"));
  fs.writeFileSync(path.join(dir, "sd.puml"), '@startuml\nparticipant "OrderService" as S\nparticipant "o : Order" as O\nS -> O : refund(x)\nS -> S : place(a)\nref over O : pay(a, b)\n@enduml\n');
  const r = run(dir, "--text", path.join(fixtures, "doc.txt"), "--forbid", "使用者");
  assert.equal(r.status, 1);
  assert.match(r.stdout, /Order\.refund\(\) is not an operation/);
  assert.match(r.stdout, /place\(\) called with 1 args/);
  assert.match(r.stdout, /pay\(\) called with 2 args/);
  assert.match(r.stdout, /forbidden term "使用者"/);
  assert.match(r.stdout, /1 placeholders left/);
});

test("check_uml --allow 1 lets the glossary name a banned term once, not twice", { skip: !hasPython }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "uml-"));
  fs.writeFileSync(path.join(dir, "once.txt"), "術語表：會員（避免：使用者）\n");
  fs.writeFileSync(path.join(dir, "twice.txt"), "術語表：會員（避免：使用者）\n使用者預約課程\n");
  assert.equal(run(fixtures, "--text", path.join(dir, "once.txt"), "--forbid", "使用者", "--allow", "1").status, 0);
  const r = run(fixtures, "--text", path.join(dir, "twice.txt"), "--forbid", "使用者", "--allow", "1");
  assert.equal(r.status, 1);
  assert.match(r.stdout, /appears 2 times/);
});

test("check_uml accepts a placeholder that is also listed under 待確認事項", { skip: !hasPython }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "uml-"));
  fs.writeFileSync(path.join(dir, "listed.txt"), "上限 【待填：每日上限】 張\n\n待確認事項\n1. 【待填：每日上限】（產品經理）\n");
  assert.equal(run(fixtures, "--text", path.join(dir, "listed.txt")).status, 0);
});

test("check_uml flags a void operation passed as an argument, not a value-returning one", { skip: !hasPython }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "uml-"));
  fs.writeFileSync(path.join(dir, "cd.puml"), "@startuml\nclass Repo {\n  +save(s: Student): void\n}\nclass Student {\n  +suspend(): void\n  +copy(): Student\n}\n@enduml\n");
  fs.writeFileSync(path.join(dir, "sd.puml"), '@startuml\nparticipant "Svc" as S\nparticipant "r : Repo" as R\nS -> R : save(st.copy())\n@enduml\n');
  assert.match(run(dir).stdout, /problems 0/);
  fs.writeFileSync(path.join(dir, "sd.puml"), '@startuml\nparticipant "Svc" as S\nparticipant "r : Repo" as R\nS -> R : save(st.suspend())\n@enduml\n');
  const r = run(dir);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /result of suspend\(\), which returns void/);
});

test("check_uml reports call arrows it cannot check (gates, labels without op(args))", { skip: !hasPython }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "uml-"));
  fs.copyFileSync(path.join(fixtures, "cd.puml"), path.join(dir, "cd.puml"));
  fs.writeFileSync(path.join(dir, "sd.puml"), '@startuml\nparticipant "o : Order" as O\n[-> O : 送出訂單\nO --> O : ok\n@enduml\n');
  const r = run(dir);
  assert.match(r.stdout, /not checked: 1 call arrows/);
  assert.equal(r.status, 0);
});
