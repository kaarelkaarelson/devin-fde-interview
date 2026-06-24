import { Auth0Client } from "@auth0/nextjs-auth0/server";
import { NextResponse } from "next/server";

// Reads AUTH0_DOMAIN, AUTH0_CLIENT_ID, AUTH0_CLIENT_SECRET, AUTH0_SECRET,
// and APP_BASE_URL from the environment. Mounts /auth/login, /auth/logout,
// and /auth/callback via the proxy middleware.
//
// prompt=login forces Auth0 to show the Universal Login screen every time
// instead of silently re-using an existing Auth0/Google session.
export const auth0 = new Auth0Client({
  authorizationParameters: {
    prompt: "login",
  },
  // On error, log a concise reason and send the user to the home page with an
  // error flag. On success, continue the normal redirect to ctx.returnTo
  // (the session cookie is persisted by the SDK onto this response).
  async onCallback(error, ctx, _session) {
    const appBaseUrl = process.env.APP_BASE_URL ?? "http://localhost:3001";
    if (error) {
      console.error("[auth0] callback failed:", error.message);
      return NextResponse.redirect(
        new URL("/?error=callback_failed", appBaseUrl)
      );
    }
    const returnTo = ctx.returnTo ?? "/";
    const dest = returnTo.startsWith("http")
      ? new URL(returnTo)
      : new URL(returnTo, appBaseUrl);
    return NextResponse.redirect(dest);
  },
});
