import type { NextRequest } from "next/server";
import { auth0 } from "@/lib/auth0";

// Next.js 16 boundary (renamed from middleware). Mounts /auth/login,
// /auth/logout, /auth/callback and refreshes the Auth0 session.
export async function proxy(request: NextRequest) {
  return await auth0.middleware(request);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt).*)",
  ],
};
