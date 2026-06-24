import { SignJWT } from "jose";
import type { SessionClaims } from "@refund-platform/contract";

const secret = () => new TextEncoder().encode(process.env.JWT_SHARED_SECRET);

// Mint a short-lived HS256 handoff token that the refund app exchanges for its
// own session cookie. Identity only — never role.
export async function mintHandoffToken(claims: {
  sub: string;
  email: string;
}): Promise<string> {
  return new SignJWT({ email: claims.email })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(claims.sub)
    .setIssuedAt()
    .setExpirationTime("5m")
    .sign(secret());
}

export type { SessionClaims };
