import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";

export const dynamic = "force-dynamic";

const RETURN_TO_COOKIE = "sso_return_to";

// Entry point for the refund app's SSO redirect:
//   GET /sso/start?returnTo=http://localhost:3000/refunds/123
// Validates returnTo against the refund origin, stashes it, then kicks off
// Auth0 login. After login the SDK returns to /sso/after-login.
export async function GET(req: NextRequest) {
  const appBaseUrl = process.env.APP_BASE_URL ?? "http://localhost:3001";
  const refundBaseUrl = process.env.REFUND_BASE_URL ?? "http://localhost:3000";

  const requested = req.nextUrl.searchParams.get("returnTo") ?? refundBaseUrl;

  // Open-redirect guard: returnTo must point at the refund app origin.
  let returnTo = refundBaseUrl;
  try {
    const url = new URL(requested, refundBaseUrl);
    if (url.origin === new URL(refundBaseUrl).origin) {
      returnTo = url.toString();
    }
  } catch {
    // fall back to refund base
  }

  const jar = await cookies();
  jar.set(RETURN_TO_COOKIE, returnTo, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 10,
  });

  const loginUrl = new URL("/auth/login", appBaseUrl);
  loginUrl.searchParams.set("returnTo", "/sso/after-login");
  return NextResponse.redirect(loginUrl);
}
