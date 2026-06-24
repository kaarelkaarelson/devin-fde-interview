import {
  REFUND_STATUS_LABELS,
  type RefundStatus,
} from "@refund-platform/contract";

const STYLES: Record<RefundStatus, string> = {
  requested: "bg-blue-100 text-blue-800 ring-blue-600/20",
  pending_approval: "bg-amber-100 text-amber-800 ring-amber-600/20",
  completed: "bg-emerald-100 text-emerald-800 ring-emerald-600/20",
  rejected: "bg-rose-100 text-rose-800 ring-rose-600/20",
};

export function StatusBadge({ status }: { status: string }) {
  const key = status as RefundStatus;
  const style = STYLES[key] ?? "bg-zinc-100 text-zinc-700 ring-zinc-600/20";
  const label = REFUND_STATUS_LABELS[key] ?? status;
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${style}`}
    >
      {label}
    </span>
  );
}
