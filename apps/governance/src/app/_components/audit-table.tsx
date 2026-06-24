import { ROLE_LABELS, type Role } from "@refund-platform/contract";

export interface AuditRowView {
  id: string;
  createdAt: string; // ISO
  actorEmail: string | null;
  actorRole: string | null;
  sourceApp: string | null;
  action: string;
  decision: string | null;
  refundId: string | null;
  targetId: string | null;
  amount: number | null;
  fromState: string | null;
  toState: string | null;
  reason: string | null;
}

const APP_LABELS: Record<string, string> = {
  refund: "Refund",
  governance: "Governance",
};

// Bordered tag showing which app produced the event.
function AppBadge({ app }: { app: string | null }) {
  if (!app) return <span className="text-zinc-400">—</span>;
  const isRefund = app === "refund";
  return (
    <span
      className={`inline-block whitespace-nowrap border px-1.5 py-0.5 text-[11px] font-medium uppercase tracking-wide ${
        isRefund ? "border-black bg-white text-black" : "border-black bg-black text-white"
      }`}
    >
      {APP_LABELS[app] ?? app}
    </span>
  );
}

function fmtTime(iso: string) {
  return new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function roleLabel(role: string | null) {
  if (!role) return "—";
  return ROLE_LABELS[role as Role] ?? role;
}

function DecisionBadge({ decision }: { decision: string | null }) {
  if (!decision) return <span className="text-zinc-400">—</span>;
  const map: Record<string, string> = {
    allowed: "border-black bg-white text-black",
    denied: "border-black bg-black text-white",
    changed: "border-black bg-zinc-200 text-black",
    info: "border-zinc-300 bg-white text-zinc-500",
  };
  return (
    <span
      className={`inline-block border px-1.5 py-0.5 text-xs uppercase tracking-wide ${
        map[decision] ?? "border-zinc-300 text-zinc-600"
      }`}
    >
      {decision}
    </span>
  );
}

// A small bordered tag for a role value (black-and-white admin style).
function RoleTag({ role }: { role: string | null }) {
  if (!role) return <span className="text-zinc-400">—</span>;
  return (
    <span className="inline-block whitespace-nowrap border border-black bg-white px-1.5 py-0.5 text-[11px] font-medium">
      {ROLE_LABELS[role as Role] ?? role}
    </span>
  );
}

// Renders the "Detail / reason" cell. Role changes get a structured, scannable
// layout: <target> [From role] → [To role]. Everything else falls back to the
// free-text reason.
function DetailCell({ row }: { row: AuditRowView }) {
  if (row.action === "user.role_changed" && (row.fromState || row.toState)) {
    return (
      <div className="flex items-center gap-1.5 whitespace-nowrap">
        {row.targetId && (
          <>
            <span className="text-[11px] uppercase tracking-wide text-zinc-500">
              Target
            </span>
            <span className="font-mono text-xs">{row.targetId}</span>
          </>
        )}
        <RoleTag role={row.fromState} />
        <span aria-hidden className="font-bold">→</span>
        <RoleTag role={row.toState} />
      </div>
    );
  }
  return <span>{row.reason ?? "—"}</span>;
}

// Scannable, bordered black-and-white audit table. Used on /audit and (compact)
// on the /admin recent activity panel.
export function AuditTable({
  rows,
  compact = false,
}: {
  rows: AuditRowView[];
  compact?: boolean;
}) {
  if (rows.length === 0) {
    return (
      <div className="border-2 border-dashed border-zinc-300 p-6 text-sm text-zinc-500">
        No audit events match.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto border-2 border-black">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="border-b-2 border-black bg-black text-left text-xs uppercase tracking-wide text-white">
            <th className="px-3 py-2 font-semibold">Time</th>
            <th className="px-3 py-2 font-semibold">Actor</th>
            <th className="px-3 py-2 font-semibold">Role</th>
            <th className="px-3 py-2 font-semibold">Action</th>
            <th className="px-3 py-2 font-semibold">Decision</th>
            <th className="px-3 py-2 font-semibold">App</th>
            <th className="px-3 py-2 font-semibold">Refund ID</th>
            {!compact && <th className="px-3 py-2 font-semibold">Amount</th>}
            <th className="min-w-[22rem] px-3 py-2 font-semibold">
              Detail / reason
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="border-b border-zinc-300 last:border-b-0 align-top">
              <td className="whitespace-nowrap px-3 py-2 font-mono text-xs">
                {fmtTime(r.createdAt)}
              </td>
              <td className="px-3 py-2 font-mono text-xs">{r.actorEmail ?? "—"}</td>
              <td className="whitespace-nowrap px-3 py-2 text-xs">
                {roleLabel(r.actorRole)}
              </td>
              <td className="whitespace-nowrap px-3 py-2 font-mono text-xs font-medium">
                {r.action}
              </td>
              <td className="px-3 py-2">
                <DecisionBadge decision={r.decision} />
              </td>
              <td className="px-3 py-2">
                <AppBadge app={r.sourceApp} />
              </td>
              <td className="whitespace-nowrap px-3 py-2 font-mono text-xs">
                {r.refundId ?? "—"}
              </td>
              {!compact && (
                <td className="whitespace-nowrap px-3 py-2 font-mono text-xs">
                  {r.amount != null ? `$${r.amount.toFixed(2)}` : "—"}
                </td>
              )}
              <td className="min-w-[22rem] px-3 py-2 text-xs text-zinc-700">
                <DetailCell row={r} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
