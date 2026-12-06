import { NextResponse } from "next/server";
import { checkPassword, SESSION_COOKIE, sessionToken } from "@/lib/auth";

export async function POST(req: Request) {
  const f = await req.formData();
  const ok = checkPassword(String(f.get("password") ?? ""));
  // Only allow same-site paths, so the login page can't be used to redirect elsewhere.
  const next = String(f.get("next") || "/");
  const safeNext = next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : "/";
  const res = NextResponse.redirect(new URL(ok ? safeNext : "/login?error=1", req.url), 303);
  if (ok) res.cookies.set(SESSION_COOKIE, sessionToken(), { httpOnly: true, secure: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 90, path: "/" });
  return res;
}
