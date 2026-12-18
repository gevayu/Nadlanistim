import { NextResponse, type NextRequest } from "next/server";
import { LOCK_COOKIE, dailyPassword, lockKey, lockPage, lockSecret } from "./lib/site-lock";

// Pre-launch lock (lib/site-lock.ts): without today's cookie, every page is the password screen.
export async function proxy(request: NextRequest) {
  const secret = lockSecret();
  if (!secret) return NextResponse.next();
  if (request.cookies.get(LOCK_COOKIE)?.value === (await lockKey(await dailyPassword(secret)))) {
    return NextResponse.next();
  }

  const url = request.nextUrl;
  const wrong = url.searchParams.get("lock") === "wrong";
  url.searchParams.delete("lock");
  return new NextResponse(lockPage(url.pathname + url.search, wrong), {
    status: 401,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}

export const config = {
  // Open: the screen's own fonts, logo and icon, the unlock form, robots.txt, and WordPress's save hook.
  // logo.png too: every WordPress email (nadlanistim-forms.php) and the wp-login screen load it from here.
  // Pictures through /_next/image stay locked too: the screen doesn't use any.
  matcher: [
    "/((?!_next/static|fonts/|v6-assets/logo\\.png|v6-assets/logo-360\\.png|favicon\\.ico|robots\\.txt|api/site-unlock|api/revalidate).*)",
  ],
};
