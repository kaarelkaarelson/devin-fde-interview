import { authorize } from "@/lib/governance";
import type { Role } from "@refund-platform/contract";

// The live role is sourced from governance on every page load (never cached
// from the session cookie). We probe with a harmless authorize call.
export async function getLiveRole(
  email: string
): Promise<{ currentRole: Role | null; roleLabel: string | null }> {
  try {
    const res = await authorize({
      actorEmail: email,
      action: "process",
      amount: 0,
    });
    return { currentRole: res.currentRole, roleLabel: res.roleLabel };
  } catch {
    return { currentRole: null, roleLabel: null };
  }
}
