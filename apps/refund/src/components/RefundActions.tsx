"use client";

import { useState, useTransition } from "react";
import type { RefundAction } from "@refund-platform/contract";
import {
  processRefund,
  approveRefund,
  rejectRefund,
  type ActionResult,
} from "@/app/refunds/[id]/actions";

export interface ActionButton {
  action: RefundAction;
  label: string;
  variant: "primary" | "danger";
}

const RUNNERS: Record<
  RefundAction,
  (id: string) => Promise<ActionResult>
> = {
  process: processRefund,
  approve: approveRefund,
  reject: rejectRefund,
};

export function RefundActions({
  refundId,
  buttons,
}: {
  refundId: string;
  buttons: ActionButton[];
}) {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<ActionResult | null>(null);

  function run(action: RefundAction) {
    setResult(null);
    startTransition(async () => {
      const res = await RUNNERS[action](refundId);
      setResult(res);
    });
  }

  if (buttons.length === 0) return null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-3">
        {buttons.map((b) => (
          <button
            key={b.action + b.label}
            type="button"
            disabled={pending}
            onClick={() => run(b.action)}
            className={
              b.variant === "primary"
                ? "rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-500 disabled:opacity-50"
                : "rounded-lg bg-white px-4 py-2 text-sm font-semibold text-rose-700 ring-1 ring-inset ring-rose-200 transition-colors hover:bg-rose-50 disabled:opacity-50"
            }
          >
            {pending ? "Working…" : b.label}
          </button>
        ))}
      </div>
      {result ? (
        <p
          className={`text-sm font-medium ${
            result.ok ? "text-emerald-700" : "text-rose-700"
          }`}
        >
          {result.message}
        </p>
      ) : null}
    </div>
  );
}
