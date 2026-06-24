import { prisma } from "@/lib/prisma";
import type { AuditRequest, AuditAction, AuditDecision } from "@refund-platform/contract";

// Map an action to a default target type for the audit row.
function targetTypeFor(action: AuditAction): string {
  if (action === "user.role_changed") return "user";
  if (action === "audit.viewed") return "audit";
  if (action === "auth.login") return "user";
  return "refund";
}

function decisionFor(action: AuditAction, explicit?: AuditDecision): AuditDecision {
  if (explicit) return explicit;
  if (action === "authorize.denied") return "denied";
  if (action === "authorize.allowed") return "allowed";
  if (action === "user.role_changed") return "changed";
  if (action === "audit.viewed") return "info";
  if (action === "auth.login") return "info";
  return "allowed";
}

// Append-only write to the governance audit_log.
export async function writeAudit(
  entry: AuditRequest & { sourceApp: "refund" | "governance"; requestPath?: string }
) {
  await prisma.auditLog.create({
    data: {
      actorEmail: entry.actorEmail,
      actorRole: entry.role ?? null,
      sourceApp: entry.sourceApp,
      action: entry.action,
      decision: decisionFor(entry.action, entry.decision),
      targetType: targetTypeFor(entry.action),
      targetId: entry.targetId ?? entry.refundId ?? null,
      refundId: entry.refundId ?? null,
      customerId: entry.customerId ?? null,
      amount: entry.amount ?? null,
      fromState: entry.fromState ?? null,
      toState: entry.toState ?? null,
      reason: entry.reason ?? null,
      requestPath: entry.requestPath ?? null,
    },
  });
}
