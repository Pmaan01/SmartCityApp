import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  const isSecure = req.url.startsWith("https://");
  const cookieName = isSecure
    ? "__Secure-authjs.session-token"
    : "authjs.session-token";
  const isAuthenticated = !!req.cookies.get(cookieName);

  const protectedPaths = ["/dashboard", "/report", "/admin", "/map", "/profile", "/onboarding", "/issues", "/worker"];
  const isProtected = protectedPaths.some((p) => pathname.startsWith(p));

  if (isProtected && !isAuthenticated) {
    return NextResponse.redirect(new URL("/auth/signin", req.url));
  }
}

export const config = {
  matcher: ["/dashboard/:path*", "/report/:path*", "/admin/:path*", "/map/:path*", "/profile/:path*", "/onboarding/:path*", "/issues/:path*", "/worker/:path*"],
};
