import { NextResponse } from "next/server";
import { LOCK_COOKIE, LOCK_MAX_AGE, lockKey, lockPassword, safeLockNext } from "@/lib/site-lock";

// The password screen's form (lib/site-lock.ts). Right password: the cookie, then back to the page asked for.
// Wrong: back to the same page with ?lock=wrong, which the screen shows as an error.
export async function POST(request: Request) {
  const form = await request.formData().catch(() => null);
  const next = safeLockNext(String(form?.get("next") ?? ""));
  const password = lockPassword();
  const tried = String(form?.get("password") ?? "").trim();
  const to = new URL(next, request.url);

  if (!password) return NextResponse.redirect(to, 303);
  const key = await lockKey(password);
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
