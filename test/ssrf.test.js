import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { ROOT } from "../src/config.js";
import {
  allowPrivateUrls,
  isPrivateHostname,
  isPrivateIp,
  resolvePublicHost,
  safeFetch,
} from "../src/lib/ssrf.js";
import { tempProject } from "./helpers.js";

test("isPrivateIp blocks private, loopback, CGNAT, metadata, ULA, and embedded IPv4 addresses", () => {
  const blocked = [
    "0.0.0.0",
    "10.0.0.1",
    "100.64.0.1",
    "100.127.255.254",
    "127.0.0.1",
    "169.254.169.254",
    "172.16.0.1",
    "172.31.255.255",
    "192.168.1.1",
    "224.0.0.1",
    "255.255.255.255",
    "::",
    "::1",
    "fc00::1",
    "fd12::1",
    "fe80::1",
    "fe80::1%eth0",
    "ff02::1",
    "::ffff:127.0.0.1",
    "::ffff:7f00:1",
    "::ffff:169.254.169.254",
    "::ffff:100.64.0.1",
    "::ffff:0:127.0.0.1",
    "64:ff9b::127.0.0.1",
    "64:ff9b:1::1",
    "2002:7f00:0001::1",
    "2001:db8::1",
    "not-an-ip",
  ];
  for (const ip of blocked) assert.equal(isPrivateIp(ip), true, ip);

  const allowed = [
    "1.1.1.1",
    "8.8.8.8",
    "93.184.216.34",
    "100.63.255.255",
    "100.128.0.1",
    "172.15.255.255",
    "172.32.0.1",
    "2606:2800:220:1:248:1893:25c8:1946",
    "::ffff:93.184.216.34",
  ];
  for (const ip of allowed) assert.equal(isPrivateIp(ip), false, ip);
});

test("isPrivateHostname blocks internal names, single-label hosts, and alternate IP notations", () => {
  for (const h of [
    "localhost",
    "sub.localhost",
    "app.local",
    "api.railway.internal",
    "metadata",
    "redis",
    "127.0.0.1",
    "100.64.0.1",
    "0x7f000001",
    "2130706433",
    "0177.0.0.1",
    "127.1",
    "[::1]",
    "[::ffff:127.0.0.1]",
    "[fd12::1]",
  ]) {
    assert.equal(isPrivateHostname(h), true, h);
  }
  assert.equal(isPrivateHostname("example.com"), false);
  assert.equal(isPrivateHostname("claude.ai"), false);
});

test("resolvePublicHost rejects DNS records containing any private IP", async () => {
  await assert.rejects(
    resolvePublicHost("rebind.example", { lookup: async () => [{ address: "127.0.0.1", family: 4 }] }),
    (e) => e.code === "SSRF_BLOCKED",
  );
  await assert.rejects(
    resolvePublicHost("mixed.example", {
      lookup: async () => [
        { address: "93.184.216.34", family: 4 },
        { address: "100.64.0.5", family: 4 },
      ],
    }),
    (e) => e.code === "SSRF_BLOCKED",
  );
  await assert.rejects(
    resolvePublicHost("v6.example", { lookup: async () => [{ address: "fd12::42", family: 6 }] }),
    (e) => e.code === "SSRF_BLOCKED",
  );
  const ok = await resolvePublicHost("ok.example", {
    lookup: async () => [{ address: "93.184.216.34", family: 4 }],
  });
  assert.equal(ok[0].address, "93.184.216.34");
});

test("safeFetch pins resolved IP (no second DNS lookup), blocks redirects to private hosts, and enforces maxBytes", async () => {
  const srv = http.createServer((req, res) => {
    if (req.url === "/redir-private") {
      res.writeHead(302, { location: "http://169.254.169.254/latest/meta-data/" });
      return res.end();
    }
    if (req.url === "/big") {
      res.writeHead(200, { "content-type": "text/plain" });
      return res.end("x".repeat(4096));
    }
    res.writeHead(200, { "content-type": "text/plain" });
    res.end("pinned-ok");
  });
  const port = await new Promise((r) => srv.listen(0, "127.0.0.1", () => r(srv.address().port)));
  try {
    let calls = 0;
    const singleUseLookup = async () => {
      calls++;
      if (calls > 1) throw new Error("DNS rebinding: lookup called more than once");
      return [{ address: "127.0.0.1", family: 4 }];
    };
    const res = await safeFetch(`http://pinned.example:${port}/`, {
      lookup: singleUseLookup,
      allowPrivate: true,
    });
    assert.equal(await res.text(), "pinned-ok");
    assert.equal(calls, 1);

    await assert.rejects(
      safeFetch(`http://rebind.example:${port}/`, {
        lookup: async () => [{ address: "127.0.0.1", family: 4 }],
      }),
      (e) => e.code === "SSRF_BLOCKED",
    );

    await assert.rejects(
      safeFetch(`http://pinned.example:${port}/redir-private`, {
        lookup: async () => [{ address: "127.0.0.1", family: 4 }],
        redirect: "error",
        allowPrivate: true,
      }),
      (e) => e.code === "REDIRECT_BLOCKED",
    );

    await assert.rejects(
      safeFetch(`http://pinned.example:${port}/redir-private`, {
        lookup: async (h) => (h === "pinned.example" ? [{ address: "127.0.0.1", family: 4 }] : []),
        redirect: "follow",
        allowPrivate: false,
      }),
      (e) => e.code === "SSRF_BLOCKED",
    );

    await assert.rejects(
      safeFetch(`http://pinned.example:${port}/big`, {
        lookup: async () => [{ address: "127.0.0.1", family: 4 }],
        maxBytes: 128,
        allowPrivate: true,
      }),
      (e) => e.code === "RESPONSE_TOO_LARGE",
    );
  } finally {
    srv.close();
  }
});

test("oauth.prepareClient blocks DNS-to-private and alternate IP client_id URLs", async () => {
  process.env.OAUTH_FILE = path.join(tempProject(), "oauth.json");
  process.env.TOTP_KEY = "k";
  const oauth = await import("../src/web/oauth.js");
  for (const id of [
    "https://0x7f000001/c.json",
    "https://2130706433/c.json",
    "https://100.64.0.1/c.json",
    "https://[::ffff:127.0.0.1]/c.json",
    "https://service.railway.internal/c.json",
  ]) {
    await assert.rejects(oauth.prepareClient({ client_id: id }), /內部網址/, id);
  }
  for (const ip of ["127.0.0.1", "169.254.169.254", "100.64.1.2", "fd12::1"]) {
    await assert.rejects(
      oauth.prepareClient(
        { client_id: "https://ssrf.attacker.example/c.json" },
        Date.now(),
        null,
        { lookup: async () => [{ address: ip, family: ip.includes(":") ? 6 : 4 }] },
      ),
      /內部網址/,
      ip,
    );
  }
});

test("Dockerfile runs non-root via entrypoint", () => {
  const df = fs.readFileSync(path.join(ROOT, "Dockerfile"), "utf8");
  assert.doesNotMatch(df, /pdfcraft|rust|cargo/i);
  assert.doesNotMatch(df, /git clone --depth 1/);
  assert.match(df, /useradd .*--uid 10001 .*app/);
  assert.match(df, /ENTRYPOINT \["\/usr\/local\/bin\/docker-entrypoint\.sh"\]/);

  const ep = fs.readFileSync(path.join(ROOT, "docker-entrypoint.sh"), "utf8");
  assert.match(ep, /exec setpriv --reuid="\$APP_USER" --regid="\$APP_USER" --init-groups/);
});
