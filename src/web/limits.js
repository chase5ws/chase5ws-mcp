import crypto from "node:crypto";

const AI_BOTS = [
  "GPTBot", "OAI-SearchBot", "ClaudeBot", "Claude-Web", "anthropic-ai", "CCBot", "Google-Extended",
  "Bytespider", "PerplexityBot", "Amazonbot", "Applebot-Extended", "meta-externalagent", "FacebookBot",
  "Diffbot", "cohere-ai", "ImagesiftBot", "Omgilibot", "Timpibot", "YouBot", "AhrefsBot", "SemrushBot", "MJ12bot",
  "DotBot", "PetalBot", "DataForSeoBot", "BLEXBot",
];

export const ROBOTS = AI_BOTS.map((b) => `User-agent: ${b}\nDisallow: /\n`).join("\n")
  + "\nUser-agent: *\nAllow: /s$\nAllow: /s/\nDisallow: /\n";

export function rateLimiter({ limit = 600, windowMs = 60_000, now = () => Date.now() } = {}) {
  const hits = new Map();
  let sweep = now();
  return (key) => {
    const t = now();
    if (t - sweep > windowMs) { for (const [k, v] of hits) if (t - v.start >= windowMs) hits.delete(k); sweep = t; }
    let h = hits.get(key);
    if (!h || t - h.start >= windowMs) { h = { start: t, count: 0 }; hits.set(key, h); }
    h.count++;
    return h.count > limit ? Math.ceil((h.start + windowMs - t) / 1000) : 0;
  };
}

export const etagOf = (data) => `"${crypto.createHash("sha1").update(data).digest("base64url")}"`;

export function fresh(req, etag) {
  const inm = String(req.headers["if-none-match"] || "");
  return Boolean(inm) && inm.split(",").some((x) => x.trim().replace(/^W\//, "") === etag);
}
