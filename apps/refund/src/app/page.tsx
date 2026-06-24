import Link from "next/link";
import {
  REFUND_STATUS_LABELS,
  type RefundStatus,
} from "@refund-platform/contract";
import { getSession } from "@/lib/session";
import { authorize } from "@/lib/governance";
import { prisma } from "@/lib/prisma";
import { formatMoney, formatDate } from "@/lib/format";
import { maskAccount } from "@/lib/mask";
import { Header } from "@/components/Header";
import { StatusBadge } from "@/components/StatusBadge";

const FILTERS: { value: string; label: string }[] = [
  { value: "all", label: "All" },
  { value: "requested", label: REFUND_STATUS_LABELS.requested },
  { value: "pending_approval", label: REFUND_STATUS_LABELS.pending_approval },
  { value: "completed", label: REFUND_STATUS_LABELS.completed },
  { value: "rejected", label: REFUND_STATUS_LABELS.rejected },
];

const VALID_STATUSES: RefundStatus[] = [
  "requested",
  "pending_approval",
  "completed",
  "rejected",
];

export default async function QueuePage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const session = await getSession();

  // ---- Unauthenticated: show landing page ----
  if (!session) {
    const appBase = process.env.APP_BASE_URL ?? "http://localhost:3000";
    const govBase = process.env.GOVERNANCE_BASE_URL ?? "http://localhost:3001";
    const loginHref = `${govBase}/sso/start?returnTo=${encodeURIComponent(appBase)}`;

    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-slate-50 via-white to-indigo-50 px-6 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-blue-500 text-3xl font-bold text-white shadow-lg shadow-indigo-200">
          ↺
        </div>
        <h1 className="mt-6 text-4xl font-semibold tracking-tight text-slate-900">
          Refund Tool
        </h1>
        <p className="mt-3 max-w-md text-base text-slate-500">
          Operations console for reviewing, approving, and processing customer
          refund requests.
        </p>
        <a
          href={loginHref}
          className="mt-8 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
        >
          Sign in to continue
          <span aria-hidden="true">&rarr;</span>
        </a>
        <p className="mt-12 text-xs text-slate-400">
          Authenticated via Governance SSO
        </p>
      </main>
    );
  }

  // ---- Authenticated: show refund queue ----
  const { status } = await searchParams;
  const roleRes = await authorize({
    actorEmail: session.email,
    action: "process",
    amount: 0,
  });
  const roleLabel = roleRes.roleLabel;

  const filter =
    status && VALID_STATUSES.includes(status as RefundStatus)
      ? (status as RefundStatus)
      : "all";

  const refunds = await prisma.refundRequest.findMany({
    where: filter === "all" ? undefined : { status: filter },
    orderBy: { createdAt: "desc" },
    include: { customer: true, transaction: true },
  });

  return (
    <div className="min-h-full bg-slate-50">
      <Header email={session.email} roleLabel={roleLabel} />
      <main className="mx-auto max-w-6xl px-6 py-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              Refund Queue
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              {refunds.length} refund request{refunds.length === 1 ? "" : "s"}
            </p>
          </div>
          <nav className="flex flex-wrap gap-2">
            {FILTERS.map((f) => {
              const active = filter === f.value;
              return (
                <Link
                  key={f.value}
                  href={f.value === "all" ? "/" : `/?status=${f.value}`}
                  className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${
                    active
                      ? "bg-indigo-600 text-white"
                      : "bg-white text-slate-600 ring-1 ring-inset ring-slate-200 hover:bg-slate-100"
                  }`}
                >
                  {f.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-200">
          <table className="min-w-full divide-y divide-slate-200">
            <thead className="bg-slate-50">
              <tr className="text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Customer</th>
                <th className="px-5 py-3">Account</th>
                <th className="px-5 py-3 text-right">Amount</th>
                <th className="px-5 py-3">Reason</th>
                <th className="px-5 py-3">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {refunds.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-12 text-center text-sm text-slate-400"
                  >
                    No refund requests match this filter.
                  </td>
                </tr>
              ) : (
                refunds.map((r) => (
                  <tr
                    key={r.id}
                    className="group cursor-pointer transition-colors hover:bg-indigo-50/50"
                  >
                    <td className="px-5 py-3">
                      <Link
                        href={`/refunds/${r.id}`}
                        className="block"
                        aria-label={`Open refund ${r.id}`}
                      >
                        <StatusBadge status={r.status} />
                      </Link>
                    </td>
                    <td className="px-5 py-3">
                      <Link
                        href={`/refunds/${r.id}`}
                        className="block font-medium text-slate-800 group-hover:text-indigo-700"
                      >
                        {r.customer.name}
                      </Link>
                    </td>
                    <td className="px-5 py-3 font-mono text-sm text-slate-500">
                      <Link href={`/refunds/${r.id}`} className="block">
                        {maskAccount(r.customer.accountNumber)}
                      </Link>
                    </td>
                    <td className="px-5 py-3 text-right font-medium text-slate-800">
                      <Link href={`/refunds/${r.id}`} className="block">
                        {formatMoney(r.amount)}
                      </Link>
                    </td>
                    <td className="max-w-xs truncate px-5 py-3 text-sm text-slate-600">
                      <Link href={`/refunds/${r.id}`} className="block truncate">
                        {r.reason}
                      </Link>
                    </td>
                    <td className="px-5 py-3 text-sm text-slate-500">
                      <Link href={`/refunds/${r.id}`} className="block">
                        {formatDate(r.createdAt)}
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}
