import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { auth0 } from "@/lib/auth0";
import { prisma } from "@/lib/prisma";
import { mintHandoffToken } from "@/lib/jwt";
import { writeAudit } from "@/lib/audit";
import type { Role } from "@refund-platform/contract";

export const dynamic = "force-dynamic";

const RETURN_TO_COOKIE = "sso_return_to";

// Lands here after Auth0 login completes. Has full request context (cookies +
// session), unlike the SDK onCallback hook. Mints the handoff JWT and bounces
// to the refund app's /sso/consume.
export async function GET(req: NextRequest) {
  const appBaseUrl = process.env.APP_BASE_URL ?? "http://localhost:3001";
  const refundBaseUrl = process.env.REFUND_BASE_URL ?? "http://localhost:3000";

  const session = await auth0.getSession();
  if (!session?.user?.email) {
    // Not authenticated — restart login.
    return NextResponse.redirect(new URL("/auth/login", appBaseUrl));
  }

  const email = String(session.user.email);
  const sub = String(session.user.sub ?? email);

  // Identity must exist in the governance directory.
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    return NextResponse.redirect(new URL("/?error=unknown_user", appBaseUrl));
  }
  // Best-effort: record the Auth0 subject for this user.
  if (!user.auth0Sub) {
    await prisma.user.update({ where: { email }, data: { auth0Sub: sub } });
  }

  // Audit the successful login (who accessed the system, and when).
  await writeAudit({
    action: "auth.login",
    actorEmail: email,
    role: user.role as Role,
    sourceApp: "governance",
  });

  const jar = await cookies();
  const stashed = jar.get(RETURN_TO_COOKIE)?.value;

  // No SSO return target → this was a direct governance login.
  if (!stashed) {
    return NextResponse.redirect(new URL("/", appBaseUrl));
  }

  // Validate stashed returnTo points at the refund origin.
  let returnTo = refundBaseUrl;
  try {
    const url = new URL(stashed, refundBaseUrl);
    if (url.origin === new URL(refundBaseUrl).origin) returnTo = url.toString();
  } catch {
    /* fall back */
  }

  const token = await mintHandoffToken({ sub, email });

  const consume = new URL("/sso/consume", refundBaseUrl);
  consume.searchParams.set("token", token);
  consume.searchParams.set("returnTo", returnTo);

  const res = NextResponse.redirect(consume);
  res.cookies.delete(RETURN_TO_COOKIE);
  return res;
}
