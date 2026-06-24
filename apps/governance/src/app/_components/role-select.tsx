"use client";

import { useRef, useTransition } from "react";
import { changeRole } from "../admin/actions";
import type { Role } from "@refund-platform/contract";

const OPTIONS: { value: Role; label: string }[] = [
  { value: "agent", label: "Support Agent" },
  { value: "manager", label: "Manager" },
  { value: "auditor", label: "Auditor" },
];

// Auto-submits the role change on selection so managers can flip roles live.
export function RoleSelect({
  userId,
  current,
}: {
  userId: string;
  current: Role;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const [pending, startTransition] = useTransition();

  return (
    <form
      ref={formRef}
      action={(fd) => startTransition(() => changeRole(fd))}
      className="flex items-center gap-2"
    >
      <input type="hidden" name="userId" value={userId} />
      <select
        name="role"
        defaultValue={current}
        disabled={pending}
        onChange={() => formRef.current?.requestSubmit()}
        className="border-2 border-black bg-white px-2 py-1 text-sm font-medium disabled:opacity-50"
      >
        {OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {pending && <span className="text-xs text-zinc-500">saving…</span>}
    </form>
  );
}
