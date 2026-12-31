import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { VERSION } from "../config.js";
import { publicSkills as sharedSkills } from "../guest.js";
import { authorRules } from "../instructions.js";
import { createHealth, installShutdown } from "../lib/shutdown.js";
import { handleMcp } from "../mcp-http.js";
import { BRAND_DIR, ICONS, ICON_TYPES, brandManifest, iconData, pageData } from "./assets.js";
import { clientIp } from "./clientip.js";
import { CORS, baseUrl, send, sendCached } from "./http-util.js";
import { ROOT } from "../root.js";
import { ROBOTS, etagOf, rateLimiter } from "./limits.js";
import { publicSkills } from "./public-skills.js";
import { activeVersion, currentVersion, splitVersion, versions, withVersion } from "../versions.js";

export { assetVersion, ASSET_FILES, ASSET_V_MARK } from "./assets.js";
export { installLine } from "./public-skills.js";

const PAGE_CSP = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; object-src 'none'; base-uri 'self'";
export const health = createHealth();

const BENCH = path.join(ROOT, "bench");
const SHOWN = 3;
export function bestVersions(scores) {
  const tried = scores.filter((s) => s.version).sort((a, b) => b.smart - a.smart || b.version - a.version).slice(0, SHOWN);
  return [...scores.filter((s) => !s.version), ...tried.sort((a, b) => a.version - b.version)];
}
const readBench = (name) => JSON.parse(fs.readFileSync(path.join(BENCH, name), "utf8"));
const siteBench = () => {
  const results = readBench("results.json");
  return { ...results, ais: results.ais.map((a) => ({ ...a, scores: bestVersions(a.scores) })), changes: readBench("changes.json") };
};

export const siteData = (base) => ({
  bench: siteBench(),
  version: VERSION, content: activeVersion(), current: currentVersion(), versions: versions(), url: base, rules: authorRules(),
  skills: sharedSkills().map(({ id, name, use, when, what, description }) => ({ id, name, use, when, what: what || description || "" })),
});

const isMcp = (req, p) => p === "/mcp" || (p === "/" && (["POST", "DELETE"].includes(req.method) || (req.method === "GET" && /text\/event-stream/.test(req.headers.accept || "") && !/text\/html/.test(req.headers.accept || ""))));

export function createWebServer() {
  const limited = rateLimiter({ limit: Number(process.env.RATE_LIMIT) || 600 });
  const server = http.createServer((req, res) => {
    const { version, path: p } = splitVersion(new URL(req.url, "http://x").pathname);
    if (version !== null && !versions().includes(version)) return send(res, 404, { error: `version ${version} not found`, versions: versions().map((n) => `/v${n}`) });
    return withVersion(version, () => answer(req, res, p));
  });
  async function answer(req, res, p) {
    try {
      if (p === "/health") { const h = health.check(); return send(res, h.status, { ...h.body, version: VERSION }); }
      if (req.method === "GET" && p === "/robots.txt") return send(res, 200, ROBOTS, { "cache-control": "public, max-age=86400" });
      if (req.method === "GET" && ICONS[p]) {
        const icon = iconData(ICONS[p]);
        return sendCached(req, res, icon.data, icon.etag, { "content-type": ICON_TYPES[path.extname(ICONS[p])], "cache-control": "public, no-cache" });
      }
      if (req.method === "GET" && (p === "/assets" || p.startsWith("/assets/"))) {
        const items = brandManifest(), base = baseUrl(req);
        if (p === "/assets" || p === "/assets/") {
          const mdH = { "content-type": "text/markdown; charset=utf-8", "access-control-allow-origin": "*", "cache-control": "public, max-age=300" };
          const body = (`# Chase.Tseng brand assets\n\nThe author's logos and avatar. **Use them only when the user asks** (e.g. "add my logo"); never on your own initiative. White version for dark backgrounds, black for light ones, monogram for small square spots. Download the PNG (transparent background) and place it where the user wants.\n\n`
            + items.map((a) => `- [${a.title}](${base}/assets/${a.file}) — ${a.size}. ${a.use}`).join("\n") + "\n");
          return sendCached(req, res, body, etagOf(body), mdH);
        }
        const item = items.find((a) => "/assets/" + a.file === p);
        if (!item) return send(res, 404, "Asset not found. See " + base + "/assets", { "content-type": "text/markdown; charset=utf-8" });
        const data = fs.readFileSync(path.join(BRAND_DIR, item.file));
        return sendCached(req, res, data, etagOf(data), { "content-type": "image/png", "access-control-allow-origin": "*", "cache-control": "public, max-age=3600" });
      }
      const wait = limited(clientIp(req));
      if (wait) return send(res, 429, { error: "請求太多，請稍後再試" }, { "retry-after": String(wait) });
      if (isMcp(req, p)) {
        for (const [k, v] of Object.entries(CORS)) res.setHeader(k, v);
        if (req.method === "OPTIONS") return res.writeHead(204).end();
        return await handleMcp(req, res);
      }
      if (req.method === "GET" && (p === "/s" || p.startsWith("/s/"))) return publicSkills(req, res, p.slice(3));
      if (req.method === "GET" && p === "/api/site") return send(res, 200, siteData(baseUrl(req)), { "cache-control": "public, max-age=60" });
      if (req.method === "GET" && p === "/") {
        const pg = pageData();
        return sendCached(req, res, pg.data, pg.etag, { "content-type": "text/html; charset=utf-8", "x-frame-options": "DENY", "content-security-policy": PAGE_CSP, "cache-control": "public, no-cache" });
      }
      return send(res, 404, { error: "not found" });
    } catch (e) {
      if (!res.headersSent) send(res, e.status || 400, { error: e.message });
    }
  }
  server.keepAliveTimeout = 95_000;
  server.headersTimeout = 100_000;
  return server;
}

export function startWeb() {
  const port = Number(process.env.PORT) || 3000, host = process.env.HOST || "0.0.0.0";
  const web = createWebServer();
  installShutdown(web, { onDrain: () => health.drain() });
  web.listen(port, host, () => console.log(`trained-by-chase ${VERSION} → http://${host === "0.0.0.0" ? "localhost" : host}:${port}/mcp`));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) startWeb();
