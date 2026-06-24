import { NextRequest, NextResponse } from "next/server";
import { verifySessionToken } from "@/lib/jwt";

const SESSION_COOKIE = "refund_session";

// Public paths that don't require a session.
const PUBLIC_PREFIXES = ["/sso/consume", "/logout"];
const PUBLIC_EXACT = ["/"];

// Next.js 16 boundary. Guards all refund pages: if there's no valid session
// cookie, redirect to the governance SSO hub with returnTo set to the page.
export async function proxy(request: NextRequest) {
  const { pathname, origin } = request.nextUrl;

  if (
    PUBLIC_EXACT.includes(pathname) ||
    PUBLIC_PREFIXES.some((p) => pathname.startsWith(p))
  ) {
    return NextResponse.next();
  }

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const identity = token ? await verifySessionToken(token) : null;

  if (identity) return NextResponse.next();

  const appBaseUrl = process.env.APP_BASE_URL ?? origin;
  const governanceBaseUrl =
    process.env.GOVERNANCE_BASE_URL ?? "http://localhost:3001";

  const returnTo = `${appBaseUrl}${pathname}${request.nextUrl.search}`;
  const start = new URL("/sso/start", governanceBaseUrl);
  start.searchParams.set("returnTo", returnTo);
  return NextResponse.redirect(start);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt).*)",
  ],
};
