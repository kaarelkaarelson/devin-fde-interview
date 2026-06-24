import { SignJWT, jwtVerify } from "jose";

const secret = () => new TextEncoder().encode(process.env.JWT_SHARED_SECRET);

export interface RefundIdentity {
  sub: string;
  email: string;
}

// Verify the short-lived handoff token minted by the governance app.
export async function verifyHandoffToken(
  token: string
): Promise<RefundIdentity | null> {
  try {
    const { payload } = await jwtVerify(token, secret());
    if (!payload.sub || typeof payload.email !== "string") return null;
    return { sub: payload.sub, email: payload.email };
  } catch {
    return null;
  }
}

// Mint the refund app's own session token (identity only; never role).
export async function mintSessionToken(identity: RefundIdentity): Promise<string> {
  return new SignJWT({ email: identity.email, purpose: "refund_session" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(identity.sub)
    .setIssuedAt()
    .setExpirationTime("8h")
    .sign(secret());
}

export async function verifySessionToken(
  token: string
): Promise<RefundIdentity | null> {
  try {
    const { payload } = await jwtVerify(token, secret());
    if (payload.purpose !== "refund_session") return null;
    if (!payload.sub || typeof payload.email !== "string") return null;
    return { sub: payload.sub, email: payload.email };
  } catch {
    return null;
  }
}
