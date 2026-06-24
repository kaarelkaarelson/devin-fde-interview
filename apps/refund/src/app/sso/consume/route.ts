import { NextRequest, NextResponse } from "next/server";
import { verifyHandoffToken, mintSessionToken } from "@/lib/jwt";
import { SESSION_COOKIE } from "@/lib/session";

export const dynamic = "force-dynamic";

// Receives the governance handoff token, verifies it, and sets the refund
// session cookie, then redirects to the originally requested page.
export async function GET(req: NextRequest) {
  const appBaseUrl = process.env.APP_BASE_URL ?? req.nextUrl.origin;
  const token = req.nextUrl.searchParams.get("token");
  const requestedReturn = req.nextUrl.searchParams.get("returnTo");

  if (!token) {
    return NextResponse.json({ error: "missing token" }, { status: 400 });
  }

  const identity = await verifyHandoffToken(token);
  if (!identity) {
    return NextResponse.json({ error: "invalid token" }, { status: 401 });
  }

  // Validate returnTo is same-origin to this app; default to home.
  let dest = new URL("/", appBaseUrl);
  if (requestedReturn) {
    try {
      const url = new URL(requestedReturn, appBaseUrl);
      if (url.origin === new URL(appBaseUrl).origin) dest = url;
    } catch {
      /* default */
    }
  }

  const sessionToken = await mintSessionToken(identity);
  const res = NextResponse.redirect(dest);
  res.cookies.set(SESSION_COOKIE, sessionToken, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 8,
  });
  return res;
}
