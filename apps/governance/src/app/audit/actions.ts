"use server";

import { getCurrentUser } from "@/lib/current-user";
import { writeAudit } from "@/lib/audit";

// Records a single audit.viewed event. Called once per session from the client
// (see LogAuditView) rather than on every server render, so tab switches and
// reloads don't flood the trail.
export async function recordAuditView() {
  const user = await getCurrentUser();
  if (!user || (user.role !== "manager" && user.role !== "auditor")) return;
  await writeAudit({
    action: "audit.viewed",
    actorEmail: user.email,
    role: user.role,
    sourceApp: "governance",
  });
}
