"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { writeAudit } from "@/lib/audit";
import { getCurrentUser } from "@/lib/current-user";
import { ROLE_LABELS, type Role } from "@refund-platform/contract";

const ROLES: Role[] = ["agent", "manager", "auditor"];

// Change a user's role. Manager-only; enforced server-side regardless of UI.
export async function changeRole(formData: FormData) {
  const caller = await getCurrentUser();
  if (!caller || caller.role !== "manager") {
    throw new Error("forbidden: managers only");
  }

  const userId = String(formData.get("userId") ?? "");
  const newRole = String(formData.get("role") ?? "");
  if (!userId || !ROLES.includes(newRole as Role)) {
    throw new Error("invalid input");
  }

  const target = await prisma.user.findUnique({ where: { id: userId } });
  if (!target) throw new Error("user not found");

  const oldRole = target.role;
  if (oldRole === newRole) return; // no-op, no audit noise

  await prisma.user.update({
    where: { id: userId },
    data: { role: newRole },
  });

  await writeAudit({
    action: "user.role_changed",
    actorEmail: caller.email,
    role: caller.role,
    sourceApp: "governance",
    targetId: target.email,
    fromState: oldRole,
    toState: newRole,
    // Human-readable fallback (also keeps free-text audit search working).
    reason: `changed ${target.email} from ${ROLE_LABELS[oldRole as Role] ?? oldRole} to ${ROLE_LABELS[newRole as Role] ?? newRole}`,
  });

  revalidatePath("/admin");
  revalidatePath("/audit");
}
