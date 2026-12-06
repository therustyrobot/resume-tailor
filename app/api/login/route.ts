import { NextResponse } from "next/server";
import { checkPassword, SESSION_COOKIE, sessionToken } from "@/lib/auth";

export async function POST(req: Request) {
  const f = await req.formData();
  const ok = checkPassword(String(f.get("password") ?? ""));
  const res = NextResponse.redirect(new URL(ok ? String(f.get("next") || "/") : "/login?error=1", req.url), 303);
  if (ok) res.cookies.set(SESSION_COOKIE, sessionToken(), { httpOnly: true, secure: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 90, path: "/" });
  return res;
}
