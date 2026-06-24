import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma";
import { getCurrentUser } from "@/lib/current-user";
import { writeAudit } from "@/lib/audit";
import { GovHeader } from "../_components/header";
import { AuditTable, type AuditRowView } from "../_components/audit-table";

export const dynamic = "force-dynamic";

const DEMO_EMAILS = [
  "agent@example.com",
  "manager@example.com",
  "auditor@example.com",
];

const ACTIONS = [
  "authorize.denied",
  "authorize.allowed",
  "refund.processed",
  "refund.approved",
  "refund.rejected",
  "refund.sent_to_approval",
  "user.role_changed",
  "audit.viewed",
];

interface AuditSearchParams {
  q?: string;
  range?: string;
  actor?: string;
  action?: string;
  app?: string;
}

export default async function AuditPage({
  searchParams,
}: {
  searchParams: Promise<AuditSearchParams>;
}) {
  const user = await getCurrentUser();
  // Managers + auditors only. Agents are bounced home.
  if (!user || (user.role !== "manager" && user.role !== "auditor")) {
    redirect("/");
  }

  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const range = sp.range === "all" ? "all" : "24h";
  const actor = sp.actor ?? "";
  const action = sp.action ?? "";
  const app = sp.app === "refund" || sp.app === "governance" ? sp.app : "";

  const hasFilters = Boolean(q || actor || action || app || sp.range);

  // Log exactly one audit.viewed when the page is opened (no active filters),
  // never on filter/search changes.
  if (!hasFilters) {
    await writeAudit({
      action: "audit.viewed",
      actorEmail: user.email,
      role: user.role,
      sourceApp: "governance",
    });
  }

  // ---- Build the filter clause (excluding the date window) ----
  const base: Prisma.AuditLogWhereInput = {};
  if (actor) base.actorEmail = actor;
  if (action) base.action = action;
  if (app) base.sourceApp = app;
  if (q) {
    const c = { contains: q, mode: "insensitive" as const };
    base.OR = [
      { actorEmail: c },
      { refundId: c },
      { customerId: c },
      { action: c },
      { reason: c },
    ];
  }

  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const where: Prisma.AuditLogWhereInput =
    range === "24h" ? { ...base, createdAt: { gte: since } } : base;

  let rows = await prisma.auditLog.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 500,
  });

  // Default 24h view fell back to nothing → show all demo data instead.
  let fellBack = false;
  if (rows.length === 0 && range === "24h") {
    rows = await prisma.auditLog.findMany({
      where: base,
      orderBy: { createdAt: "desc" },
      take: 500,
    });
    fellBack = rows.length > 0;
  }

  const view: AuditRowView[] = rows.map((r) => ({
    id: r.id,
    createdAt: r.createdAt.toISOString(),
    actorEmail: r.actorEmail,
    actorRole: r.actorRole,
    sourceApp: r.sourceApp,
    action: r.action,
    decision: r.decision,
    refundId: r.refundId,
    targetId: r.targetId,
    amount: r.amount != null ? Number(r.amount) : null,
    fromState: r.fromState,
    toState: r.toState,
    reason: r.reason,
  }));

  // Actor options: demo emails + current admin (deduped).
  const actorOptions = Array.from(new Set([...DEMO_EMAILS, user.email]));

  const inputCls =
    "border-2 border-black bg-white px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-black/30";

  return (
    <>
      <GovHeader email={user.email} role={user.role} active="audit" />
      <main className="mx-auto w-full max-w-6xl px-6 py-10">
        <h1 className="font-serif text-3xl font-bold tracking-tight">
          Audit log
        </h1>
        <p className="mt-1 text-sm text-zinc-600">
          Append-only governance trail. {user.role === "auditor"
            ? "Read-only compliance view."
            : "Review authorization, refund, and role-change events."}
        </p>

        {/* Filters: plain GET form, no client JS. */}
        <form
          method="get"
          className="mt-6 flex flex-wrap items-end gap-3 border-2 border-black p-4"
        >
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold uppercase tracking-wide">
              Search
            </span>
            <input
              type="text"
              name="q"
              defaultValue={q}
              placeholder="actor, refund, customer, action, reason…"
              className={`${inputCls} w-72`}
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold uppercase tracking-wide">
              Date range
            </span>
            <select name="range" defaultValue={range} className={inputCls}>
              <option value="24h">Last 24 hours</option>
              <option value="all">All demo data</option>
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold uppercase tracking-wide">
              Actor
            </span>
            <select name="actor" defaultValue={actor} className={inputCls}>
              <option value="">All actors</option>
              {actorOptions.map((e) => (
                <option key={e} value={e}>
                  {e}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold uppercase tracking-wide">
              App
            </span>
            <select name="app" defaultValue={app} className={inputCls}>
              <option value="">All apps</option>
              <option value="refund">Refund</option>
              <option value="governance">Governance</option>
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold uppercase tracking-wide">
              Action
            </span>
            <select name="action" defaultValue={action} className={inputCls}>
              <option value="">All actions</option>
              {ACTIONS.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </label>

          <button
            type="submit"
            className="border-2 border-black bg-black px-4 py-1.5 text-sm font-semibold uppercase tracking-wide text-white hover:bg-white hover:text-black"
          >
            Apply
          </button>
          <a
            href="/audit"
            className="px-3 py-1.5 text-sm underline underline-offset-2"
          >
            Reset
          </a>
        </form>

        {fellBack && (
          <p className="mt-3 text-xs text-zinc-500">
            No events in the last 24 hours — showing all demo data.
          </p>
        )}

        <p className="mt-4 text-xs uppercase tracking-wide text-zinc-500">
          {view.length} event{view.length === 1 ? "" : "s"}
        </p>
        <div className="mt-2">
          <AuditTable rows={view} />
        </div>
      </main>
    </>
  );
}
