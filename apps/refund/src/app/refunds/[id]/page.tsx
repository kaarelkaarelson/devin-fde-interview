import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { authorize } from "@/lib/governance";
import { formatMoney, formatDate, toNumber } from "@/lib/format";
import { maskAccount } from "@/lib/mask";
import { Header } from "@/components/Header";
import { StatusBadge } from "@/components/StatusBadge";
import {
  RefundActions,
  type ActionButton,
} from "@/components/RefundActions";

export default async function RefundDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/");

  const { id } = await params;

  const refund = await prisma.refundRequest.findUnique({
    where: { id },
    include: { customer: true, transaction: true },
  });
  if (!refund) notFound();

  const amount = toNumber(refund.amount);

  // Available actions come from governance, per the current status + live role.
  // The authorize responses include the role, so we extract it from the first call.
  const buttons: ActionButton[] = [];
  let roleLabel: string | null = null;

  if (refund.status === "requested") {
    const [proc, rej] = await Promise.all([
      authorize({ actorEmail: session.email, action: "process", amount }),
      authorize({ actorEmail: session.email, action: "reject", amount }),
    ]);
    roleLabel = proc.roleLabel;
    if (proc.allow) {
      buttons.push({ action: "process", label: "Process", variant: "primary" });
    } else if (proc.requiresApproval) {
      buttons.push({
        action: "process",
        label: "Send for approval",
        variant: "primary",
      });
    }
    if (rej.allow) {
      buttons.push({ action: "reject", label: "Reject", variant: "danger" });
    }
  } else if (refund.status === "pending_approval") {
    const [app, rej] = await Promise.all([
      authorize({ actorEmail: session.email, action: "approve", amount }),
      authorize({ actorEmail: session.email, action: "reject", amount }),
    ]);
    roleLabel = app.roleLabel;
    // Managers can approve (allowed). For the demo we ALSO surface the Approve
    // button to Support Agents so the governance denial is visible: clicking it
    // is rejected server-side, the refund is unchanged, and an authorize.denied
    // row is written. Auditors stay read-only (no button).
    if (app.allow || app.currentRole === "agent") {
      buttons.push({ action: "approve", label: "Approve", variant: "primary" });
    }
    if (rej.allow) {
      buttons.push({ action: "reject", label: "Reject", variant: "danger" });
    }
  } else {
    // Terminal states: no authorize calls needed, fetch role separately for header
    const res = await authorize({
      actorEmail: session.email,
      action: "process",
      amount: 0,
    });
    roleLabel = res.roleLabel;
  }

  const isTerminal =
    refund.status === "completed" || refund.status === "rejected";

  return (
    <div className="min-h-full bg-slate-50">
      <Header email={session.email} roleLabel={roleLabel} />
      <main className="mx-auto max-w-3xl px-6 py-8">
        <Link
          href="/"
          className="inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-700"
        >
          ← Back to queue
        </Link>

        <div className="mt-4 overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-200">
          <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-5">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
                {formatMoney(refund.amount)} refund
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                {refund.customer.name} · {maskAccount(refund.customer.accountNumber)}
              </p>
            </div>
            <StatusBadge status={refund.status} />
          </div>

          <dl className="divide-y divide-slate-100">
            <Row label="Customer">{refund.customer.name}</Row>
            <Row label="Account ending">
              <span className="font-mono">
                {maskAccount(refund.customer.accountNumber)}
              </span>
            </Row>
            <Row label="Amount">{formatMoney(refund.amount)}</Row>
            <Row label="Reason">{refund.reason}</Row>
            <Row label="Transaction">
              {refund.transaction.merchant} · {formatMoney(refund.transaction.amount)}
              <span className="text-slate-400">
                {" "}
                · {formatDate(refund.transaction.createdAt)}
              </span>
            </Row>
            <Row label="Requested">{formatDate(refund.createdAt)}</Row>
            <Row label="Evidence">
              {refund.evidenceUrl ? (
                <a
                  href={refund.evidenceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-indigo-600 hover:text-indigo-700"
                >
                  View evidence ↗
                </a>
              ) : (
                <span className="text-slate-400">None provided</span>
              )}
            </Row>
          </dl>
        </div>

        <div className="mt-6">
          {isTerminal ? (
            <p className="rounded-lg bg-slate-100 px-4 py-3 text-sm text-slate-600">
              This refund is finalized ({refund.status}). No further actions are
              available.
            </p>
          ) : buttons.length > 0 ? (
            <RefundActions refundId={refund.id} buttons={buttons} />
          ) : (
            <p className="rounded-lg bg-slate-100 px-4 py-3 text-sm text-slate-600">
              You do not have permission to act on this refund.
            </p>
          )}
        </div>
      </main>
    </div>
  );
}

function Row({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid grid-cols-3 gap-4 px-6 py-3.5">
      <dt className="text-sm font-medium text-slate-500">{label}</dt>
      <dd className="col-span-2 text-sm text-slate-800">{children}</dd>
    </div>
  );
}
