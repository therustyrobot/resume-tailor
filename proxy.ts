import { NextResponse, type NextRequest } from "next/server";

// Pages need a login; API routes check it themselves (the webhook uses its own token).
export function proxy(req: NextRequest) {
  if (!process.env.APP_PASSWORD) return NextResponse.next();
  const { pathname } = req.nextUrl;
  if (pathname.startsWith("/api") || pathname.startsWith("/login") || pathname.startsWith("/_next")) return NextResponse.next();
  if (!req.cookies.get("rt_session")) {
    const url = new URL("/login", req.url);
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}
