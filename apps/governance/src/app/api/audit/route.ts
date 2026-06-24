import { NextRequest, NextResponse } from "next/server";
import { requireServiceToken } from "@/lib/service-token";
import { writeAudit } from "@/lib/audit";
import type { AuditRequest } from "@refund-platform/contract";

export const dynamic = "force-dynamic";

// Append-only audit sink for business + governance events from the refund app.
export async function POST(req: NextRequest) {
  const denied = requireServiceToken(req);
  if (denied) return denied;

  const body = (await req.json()) as Partial<AuditRequest>;
  if (!body.actorEmail || !body.action) {
    return NextResponse.json({ error: "missing fields" }, { status: 400 });
  }

  await writeAudit({
    actorEmail: body.actorEmail,
    role: body.role ?? null,
    action: body.action,
    decision: body.decision,
    refundId: body.refundId ?? null,
    customerId: body.customerId ?? null,
    amount: body.amount ?? null,
    fromState: body.fromState ?? null,
    toState: body.toState ?? null,
    reason: body.reason ?? null,
    detail: body.detail ?? null,
    sourceApp: "refund",
    requestPath: "/api/audit",
  });

  return NextResponse.json({ ok: true });
}
