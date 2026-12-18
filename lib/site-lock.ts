// Pre-launch lock. While SITE_LOCK_SECRET is set (a Vercel env variable), every page answers with a password
// screen until the visitor enters the day's password (proxy.ts, app/api/site-unlock). Delete the variable and
// redeploy to open the site. The check runs on the server before Vercel's cache, so no page content reaches a
// visitor without it.
// The password changes at midnight Israel time: it is derived from the secret and the Israel date, so yesterday's
// password and yesterday's cookie stop working on their own, with no redeploy. WordPress (mu-plugin
// nadlanistim-site-lock-mail.php, same secret in wp-config as NADLANISTIM_SITE_LOCK_SECRET) mails the new one
// each night. Both sides must keep dailyPassword() identical; lib/site-lock.test.mjs pins a known value.
// ponytail: no rate limit on guesses (8 chars from 31 = ~2^39, one day to guess). Add a Vercel Firewall rate limit
// on /api/site-unlock if the lock has to hold against more than casual visitors.

export const LOCK_COOKIE = "nad_site_lock";
export const LOCK_MAX_AGE = 60 * 60 * 24;

export const lockSecret = () => process.env.SITE_LOCK_SECRET?.trim() ?? "";

const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789"; // no i, l, o, 0, 1: nothing to misread in an email

/** Today's date in Israel as YYYY-MM-DD. */
export const israelDate = (at = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem" }).format(at);

/** The password for one Israel date, like "k7m2-x9pq". Must match nadlanistim_site_lock_password() in PHP. */
export async function dailyPassword(secret: string, date = israelDate()): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
  ]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(`nadlanistim-site-lock:${date}`)));
  const chars = Array.from(mac.slice(0, 8), (b) => ALPHABET[b % ALPHABET.length]).join("");
  return `${chars.slice(0, 4)}-${chars.slice(4)}`;
}

/** What the cookie holds: a hash of the password, so the password itself never sits in the browser.
 *  Case, spaces and the dash don't matter when typing it. */
export async function lockKey(password: string): Promise<string> {
  const typed = password.toLowerCase().replace(/[^a-z0-9]/g, "");
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`nadlanistim-site-lock:${typed}`));
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Only a path on this site, so the form can't be used to send someone elsewhere. */
export const safeLockNext = (next: string | null | undefined) =>
  next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : "/";

const attr = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

/** The password screen: a standalone page, so nothing of the site (layout, scripts, WordPress data) loads behind it. */
export function lockPage(next: string, wrong: boolean): string {
  return `<!doctype html>
<html lang="he" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="#07080F">
<title>הנדלניסטים</title>
<link rel="icon" href="/favicon.ico">
<link rel="preload" href="/fonts/GoogleSans-Bold-heb.woff2" as="font" type="font/woff2" crossorigin>
<style>
@font-face { font-family: "Google Sans"; src: url(/fonts/GoogleSans-Regular-heb.woff2) format("woff2"); font-weight: 400; font-display: swap; }
@font-face { font-family: "Google Sans"; src: url(/fonts/GoogleSans-Bold-heb.woff2) format("woff2"); font-weight: 700; font-display: swap; }
*, *::before, *::after { box-sizing: border-box; }
html, body { margin: 0; height: 100%; }
body {
  font-family: "Google Sans", "Heebo", system-ui, sans-serif; color: #F5F7FB; background: #07080F;
  -webkit-font-smoothing: antialiased;
}
.lock {
  position: fixed; inset: 0; display: grid; place-items: center; padding: 16px; overflow: auto;
  background:
    radial-gradient(60vmax 60vmax at 85% 10%, rgba(139,92,246,.32), transparent 60%),
    radial-gradient(55vmax 55vmax at 10% 90%, rgba(34,211,238,.18), transparent 60%),
    radial-gradient(45vmax 45vmax at 50% 55%, rgba(244,114,182,.14), transparent 65%),
    #07080F;
}
.lock__card {
  width: 100%; max-width: 420px; padding: 40px 32px 32px; border-radius: 28px; text-align: center;
  background: rgba(255,255,255,.05); border: 1px solid rgba(255,255,255,.12);
  backdrop-filter: blur(24px); box-shadow: 0 30px 80px rgba(0,0,0,.45);
}
.lock__logo { display: block; width: 180px; height: auto; margin: 0 auto 28px; }
h1 { margin: 0 0 8px; font-size: 26px; font-weight: 700; letter-spacing: -.01em; }
.lock__note { margin: 0 0 28px; font-size: 15px; color: rgba(255,255,255,.6); }
label { display: block; margin-bottom: 8px; font-size: 14px; text-align: right; color: rgba(255,255,255,.75); }
input {
  width: 100%; padding: 14px 18px; border-radius: 14px; font: inherit; font-size: 16px; color: #F5F7FB;
  background: rgba(255,255,255,.06); border: 1px solid rgba(255,255,255,.16); direction: ltr; text-align: center;
}
input:focus { outline: 2px solid #22D3EE; outline-offset: 2px; border-color: transparent; }
input[aria-invalid="true"] { border-color: #F472B6; }
.lock__error { margin: 10px 0 0; font-size: 14px; color: #F9A8D4; text-align: right; }
button {
  width: 100%; margin-top: 20px; padding: 14px 26px; border: 0; border-radius: 999px; cursor: pointer;
  font: inherit; font-size: 16px; font-weight: 700; color: #fff;
  background: linear-gradient(135deg, #8B5CF6 0%, #4F8DFB 60%, #22D3EE 100%);
  box-shadow: 0 12px 32px rgba(79,141,251,.35);
}
button:hover { box-shadow: 0 18px 48px rgba(79,141,251,.5); }
button:focus-visible { outline: 2px solid #F5F7FB; outline-offset: 3px; }
</style>
</head>
<body>
<main class="lock">
  <div class="lock__card" role="dialog" aria-modal="true" aria-labelledby="lock-title">
    <img class="lock__logo" src="/v6-assets/logo-360.png" width="360" height="114" alt="הנדלניסטים">
    <h1 id="lock-title">האתר עוד סגור</h1>
    <p class="lock__note">הכניסה כרגע בסיסמה בלבד. הסיסמה מתחלפת כל לילה בחצות.</p>
    <form method="post" action="/api/site-unlock">
      <input type="hidden" name="next" value="${attr(next)}">
      <label for="lock-password">סיסמה</label>
      <input id="lock-password" name="password" type="password" autocomplete="current-password" required autofocus${
        wrong ? ' aria-invalid="true" aria-describedby="lock-error"' : ""
      }>
      ${wrong ? '<p class="lock__error" id="lock-error" role="alert">הסיסמה לא נכונה. נסו שוב.</p>' : ""}
      <button type="submit">כניסה</button>
    </form>
  </div>
</main>
</body>
</html>`;
}
