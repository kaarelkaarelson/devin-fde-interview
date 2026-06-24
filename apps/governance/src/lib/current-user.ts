import { auth0 } from "@/lib/auth0";
import { prisma } from "@/lib/prisma";
import type { Role } from "@refund-platform/contract";

export interface CurrentUser {
  email: string;
  name: string;
  role: Role;
}

// Reads the Auth0 session, resolves the user by email in the governance
// directory, and returns their current role. Returns null when there is no
// session or the email is not provisioned.
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const session = await auth0.getSession();
  const email = session?.user?.email ? String(session.user.email) : null;
  if (!email) return null;

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return null;

  return { email: user.email, name: user.name, role: user.role as Role };
}
