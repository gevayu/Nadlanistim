import { NextResponse } from "next/server";
import { LOCK_COOKIE, LOCK_MAX_AGE, dailyPassword, lockKey, lockSecret, safeLockNext } from "@/lib/site-lock";

// The password screen's form (lib/site-lock.ts). Right password: the cookie, then back to the page asked for.
// Wrong: back to the same page with ?lock=wrong, which the screen shows as an error.
export async function POST(request: Request) {
  const form = await request.formData().catch(() => null);
  const next = safeLockNext(String(form?.get("next") ?? ""));
  const secret = lockSecret();
  const tried = String(form?.get("password") ?? "");
  const to = new URL(next, request.url);

  if (!secret) return NextResponse.redirect(to, 303);
  const key = await lockKey(await dailyPassword(secret));
  if ((await lockKey(tried)) !== key) {
    to.searchParams.set("lock", "wrong");
    return NextResponse.redirect(to, 303);
  }
  const res = NextResponse.redirect(to, 303);
  res.cookies.set(LOCK_COOKIE, key, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: LOCK_MAX_AGE,
  });
  return res;
}
