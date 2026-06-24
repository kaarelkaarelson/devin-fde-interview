import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/current-user";
import { ROLE_LABELS, type Role } from "@refund-platform/contract";
import { GovHeader } from "../_components/header";
import { RoleSelect } from "../_components/role-select";
import { AuditTable, type AuditRowView } from "../_components/audit-table";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await getCurrentUser();
  // Managers only. Auditors and agents are bounced to home.
  if (!user || user.role !== "manager") redirect("/");

  const [users, recent] = await Promise.all([
    prisma.user.findMany({ orderBy: { email: "asc" } }),
    prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 8 }),
  ]);

  const recentRows: AuditRowView[] = recent.map((r) => ({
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

  return (
    <>
      <GovHeader email={user.email} role={user.role} active="admin" />
      <main className="mx-auto w-full max-w-6xl px-6 py-10">
        <h1 className="font-serif text-3xl font-bold tracking-tight">Users</h1>
        <p className="mt-1 text-sm text-zinc-600">
          Change a user&apos;s role to flip their permissions live. Every change
          is recorded in the audit trail.
        </p>

        <div className="mt-6 overflow-x-auto border-2 border-black">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b-2 border-black bg-black text-left text-xs uppercase tracking-wide text-white">
                <th className="px-3 py-2 font-semibold">Name</th>
                <th className="px-3 py-2 font-semibold">Email</th>
                <th className="px-3 py-2 font-semibold">Current role</th>
                <th className="px-3 py-2 font-semibold">Change role</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-b border-zinc-300 last:border-b-0">
                  <td className="px-3 py-2 font-medium">{u.name}</td>
                  <td className="px-3 py-2 font-mono text-xs">{u.email}</td>
                  <td className="px-3 py-2">
                    {ROLE_LABELS[u.role as Role] ?? u.role}
                  </td>
                  <td className="px-3 py-2">
                    <RoleSelect userId={u.id} current={u.role as Role} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <section className="mt-12">
          <h2 className="font-serif text-2xl font-bold tracking-tight">
            Recent activity
          </h2>
          <p className="mt-1 text-sm text-zinc-600">
            Latest {recentRows.length} events. See the{" "}
            <a href="/audit" className="underline underline-offset-2">
              audit log
            </a>{" "}
            for full history and filters.
          </p>
          <div className="mt-4">
            <AuditTable rows={recentRows} compact />
          </div>
        </section>
      </main>
    </>
  );
}
