import { cookies } from "next/headers";
import { verifySessionToken, type RefundIdentity } from "@/lib/jwt";

export const SESSION_COOKIE = "refund_session";

// Read + verify the current refund session (identity only). Returns null if
// unauthenticated. Role is NEVER cached here — ask governance for that.
export async function getSession(): Promise<RefundIdentity | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}
