"use server";

import { revalidatePath } from "next/cache";
import type { RefundAction } from "@refund-platform/contract";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { authorize, executeRefund, audit } from "@/lib/governance";
import { toNumber } from "@/lib/format";

const TERMINAL = new Set(["completed", "rejected"]);

export type ActionResult = { ok: boolean; message: string };

async function runAction(
  refundId: string,
  action: RefundAction
): Promise<ActionResult> {
  // a. identity
  const session = await getSession();
  if (!session) return { ok: false, message: "Not authenticated." };
  const actorEmail = session.email;

  // b. load refund; no-op if terminal
  const refund = await prisma.refundRequest.findUnique({
    where: { id: refundId },
  });
  if (!refund) return { ok: false, message: "Refund not found." };
  if (TERMINAL.has(refund.status)) {
    return { ok: false, message: "This refund is already finalized." };
  }

  const amount = toNumber(refund.amount);
  const fromState = refund.status;

  // c. authorize (governance is the only decision point)
  const res = await authorize({ actorEmail, action, amount });
  const permitted = res.allow || res.requiresApproval;

  // d. log the decision
  await audit({
    actorEmail,
    role: res.currentRole,
    action: permitted ? "authorize.allowed" : "authorize.denied",
    decision: permitted ? "allowed" : "denied",
    refundId,
    customerId: refund.customerId,
    amount,
    reason: res.reason,
  });

  // denied -> leave refund unchanged
  if (!permitted) {
    return {
      ok: false,
      message: res.reason || "You are not permitted to perform this action.",
    };
  }

  // e. lifecycle per PLAN section 8
  if (action === "process") {
    if (res.allow) {
      await executeRefund({ refundId, amount });
      await prisma.refundRequest.update({
        where: { id: refundId },
        data: {
          status: "completed",
          approvedBy: actorEmail,
          decidedAt: new Date(),
        },
      });
      await audit({
        actorEmail,
        role: res.currentRole,
        action: "refund.processed",
        decision: "changed",
        refundId,
        customerId: refund.customerId,
        amount,
        fromState,
        toState: "completed",
      });
      finalize(refundId);
      return { ok: true, message: "Refund processed." };
    }
    // requiresApproval (agent over threshold) — no money moves
    await prisma.refundRequest.update({
      where: { id: refundId },
      data: { status: "pending_approval" },
    });
    await audit({
      actorEmail,
      role: res.currentRole,
      action: "refund.sent_to_approval",
      decision: "changed",
      refundId,
      customerId: refund.customerId,
      amount,
      fromState,
      toState: "pending_approval",
    });
    finalize(refundId);
    return { ok: true, message: "Refund sent for approval." };
  }

  if (action === "approve") {
    await executeRefund({ refundId, amount });
    await prisma.refundRequest.update({
      where: { id: refundId },
      data: {
        status: "completed",
        approvedBy: actorEmail,
        decidedAt: new Date(),
      },
    });
    await audit({
      actorEmail,
      role: res.currentRole,
      action: "refund.approved",
      decision: "changed",
      refundId,
      customerId: refund.customerId,
      amount,
      fromState,
      toState: "completed",
    });
    finalize(refundId);
    return { ok: true, message: "Refund approved and processed." };
  }

  // reject — no executeRefund
  await prisma.refundRequest.update({
    where: { id: refundId },
    data: { status: "rejected", decidedAt: new Date() },
  });
  await audit({
    actorEmail,
    role: res.currentRole,
    action: "refund.rejected",
    decision: "changed",
    refundId,
    customerId: refund.customerId,
    amount,
    fromState,
    toState: "rejected",
  });
  finalize(refundId);
  return { ok: true, message: "Refund rejected." };
}

function finalize(refundId: string) {
  // f. refresh detail + queue
  revalidatePath(`/refunds/${refundId}`);
  revalidatePath("/");
}

export async function processRefund(refundId: string): Promise<ActionResult> {
  return runAction(refundId, "process");
}

export async function approveRefund(refundId: string): Promise<ActionResult> {
  return runAction(refundId, "approve");
}

export async function rejectRefund(refundId: string): Promise<ActionResult> {
  return runAction(refundId, "reject");
}
