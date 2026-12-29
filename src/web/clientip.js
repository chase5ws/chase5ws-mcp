export function clientIp(req, env = process.env) {
  if (String(env.TRUST_CF || "").trim() === "1") {
    const cf = String(req.headers["cf-connecting-ip"] || "").trim();
    if (cf) return cf;
  }
  const parts = String(req.headers["x-forwarded-for"] || "").split(",").map((s) => s.trim()).filter(Boolean);
  if (parts.length) return parts[parts.length - 1];
  return String(req.socket?.remoteAddress || "?").trim() || "?";
}
