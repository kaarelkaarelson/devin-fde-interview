"use client";

import { useOptimistic, useTransition } from "react";
import { changeRole } from "../admin/actions";
import { ROLE_LABELS, type Role } from "@refund-platform/contract";

const OPTIONS: Role[] = ["agent", "manager", "auditor"];

// Controlled select driven by useOptimistic so the change shows immediately and
// then reconciles to the server-confirmed value after revalidation (no
// snap-back). The optimistic value automatically reverts to `current` if the
// server action fails.
export function RoleSelect({
  userId,
  current,
}: {
  userId: string;
  current: Role;
}) {
  const [pending, startTransition] = useTransition();
  const [optimisticRole, setOptimisticRole] = useOptimistic<Role>(current);

  function onChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const role = e.target.value as Role;
    if (role === current) return;
    startTransition(async () => {
      setOptimisticRole(role); // instant UI update
      const fd = new FormData();
      fd.set("userId", userId);
      fd.set("role", role);
      await changeRole(fd); // revalidatePath refreshes `current` to the truth
    });
  }

  return (
    <div className="flex items-center gap-2">
      <select
        name="role"
        value={optimisticRole}
        disabled={pending}
        onChange={onChange}
        className="border-2 border-black bg-white px-2 py-1 text-sm font-medium disabled:opacity-50"
      >
        {OPTIONS.map((r) => (
          <option key={r} value={r}>
            {ROLE_LABELS[r]}
          </option>
        ))}
      </select>
      {pending && <span className="text-xs text-zinc-500">saving…</span>}
    </div>
  );
}
