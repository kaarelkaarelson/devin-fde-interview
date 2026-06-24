import { prisma } from "@/lib/prisma";
import {
  ROLE_LABELS,
  type AuthorizeResponse,
  type Role,
  type RefundAction,
} from "@refund-platform/contract";

const DEFAULT_THRESHOLD = 500;

export async function getThreshold(): Promise<number> {
  const row = await prisma.policy.findUnique({
    where: { key: "approval_threshold" },
  });
  const parsed = row ? Number(row.value) : NaN;
  return Number.isFinite(parsed) ? parsed : DEFAULT_THRESHOLD;
}

export async function getRoleByEmail(email: string): Promise<Role | null> {
  const user = await prisma.user.findUnique({ where: { email } });
  return (user?.role as Role) ?? null;
}

// Roles-only policy decision point. Mirrors PLAN.md section 8 / 10.
export async function decide(
  actorEmail: string,
  action: RefundAction,
  amount: number
): Promise<AuthorizeResponse> {
  const role = await getRoleByEmail(actorEmail);
  const base = {
    currentRole: role,
    roleLabel: role ? ROLE_LABELS[role] : null,
  };

  if (!role) {
    return { allow: false, requiresApproval: false, reason: "unknown user", ...base };
  }

  const threshold = await getThreshold();

  // Auditor: read-only, no mutations.
  if (role === "auditor") {
    return {
      allow: false,
      requiresApproval: false,
      reason: "auditor is read-only",
      ...base,
    };
  }

  if (action === "reject") {
    // Both agent and manager may reject (rejection prevents money movement).
    return { allow: true, requiresApproval: false, reason: "reject allowed", ...base };
  }

  if (action === "approve") {
    // Only managers may approve a pending_approval refund.
    if (role === "manager") {
      return { allow: true, requiresApproval: false, reason: "manager approval", ...base };
    }
    return {
      allow: false,
      requiresApproval: false,
      reason: "approval requires manager",
      ...base,
    };
  }

  // action === "process"
  if (role === "manager") {
    return { allow: true, requiresApproval: false, reason: "manager process", ...base };
  }
  // agent
  if (amount <= threshold) {
    return {
      allow: true,
      requiresApproval: false,
      reason: `within threshold (${threshold})`,
      ...base,
    };
  }
  return {
    allow: false,
    requiresApproval: true,
    reason: `above threshold (${threshold}); requires manager approval`,
    ...base,
  };
}
