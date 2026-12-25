import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const AUTH_COOKIE_NAME = "cw_session";

/** Optimistic navigation guard only. Authoritative role checks happen in server layouts and Laravel. */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasSessionCookie = request.cookies.has(AUTH_COOKIE_NAME);
  const protectedPath = pathname.startsWith("/admin") || pathname.startsWith("/owner") || pathname.startsWith("/mechanic");

  if (protectedPath && !hasSessionCookie) return NextResponse.redirect(new URL("/login", request.url));
  return NextResponse.next();
}

export const config = { matcher: ["/admin/:path*", "/owner/:path*", "/mechanic/:path*"] };
