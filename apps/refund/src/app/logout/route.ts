import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE } from "@/lib/session";

export const dynamic = "force-dynamic";

// Logs out of the refund app: clears the local session cookie, then ends the
// Auth0 session via the governance hub and returns to the refund app so you can
// immediately sign in as a different user (fast role switching for the demo).
export async function GET(req: NextRequest) {
  const refundBase = process.env.APP_BASE_URL ?? req.nextUrl.origin;
  const govBase = process.env.GOVERNANCE_BASE_URL ?? "http://localhost:3001";

  const logoutUrl = new URL("/auth/logout", govBase);
  logoutUrl.searchParams.set("returnTo", refundBase);

  const res = NextResponse.redirect(logoutUrl);
  res.cookies.delete(SESSION_COOKIE);
  return res;
}
