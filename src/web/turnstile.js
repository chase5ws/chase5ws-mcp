const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export const turnstileSiteKey = (env = process.env) => (env.TURNSTILE_SITE_KEY && env.TURNSTILE_SECRET_KEY ? env.TURNSTILE_SITE_KEY : "");

export const turnstileWidget = (env = process.env) => {
  const key = turnstileSiteKey(env);
  return key ? `<div class="cf-turnstile" data-sitekey="${key.replace(/[^\w-]/g, "")}" data-theme="auto" style="margin-top:14px"></div>
<script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>` : "";
};

export async function turnstileOk(token, ip, { env = process.env, fetchFn = fetch } = {}) {
  if (!turnstileSiteKey(env)) return true;
  if (!token) return false;
  try {
    const body = new URLSearchParams({ secret: env.TURNSTILE_SECRET_KEY, response: String(token).slice(0, 2048) });
    if (ip && ip !== "?") body.set("remoteip", ip);
    const res = await fetchFn(VERIFY_URL, { method: "POST", body, signal: AbortSignal.timeout(8000) });
    const data = await res.json();
    return data?.success === true;
  } catch { return false; }
}
