import Link from "next/link";
import { ROLE_LABELS, type Role } from "@refund-platform/contract";

// Shared governance chrome: high-contrast black masthead, distinct from the
// blue refund operations UI.
export function GovHeader({
  email,
  role,
  active,
}: {
  email: string;
  role: Role;
  active?: "home" | "admin" | "audit";
}) {
  const isManager = role === "manager";
  const isAuditor = role === "auditor";
  const linkBase =
    "px-3 py-1.5 text-sm uppercase tracking-wide border border-transparent hover:border-white/60";
  const activeCls = "border-white/80 bg-white text-black";

  return (
    <header className="border-b-2 border-black bg-black text-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link href="/" className="font-serif text-2xl font-bold tracking-tight">
            Governance Service
          </Link>
          <p className="mt-0.5 font-mono text-xs text-white/70">
            {email} · {ROLE_LABELS[role]}
          </p>
        </div>
        <nav className="flex items-center gap-2">
          <Link
            href="/"
            className={`${linkBase} ${active === "home" ? activeCls : ""}`}
          >
            Home
          </Link>
          {isManager && (
            <Link
              href="/admin"
              className={`${linkBase} ${active === "admin" ? activeCls : ""}`}
            >
              Admin
            </Link>
          )}
          {(isManager || isAuditor) && (
            <Link
              href="/audit"
              className={`${linkBase} ${active === "audit" ? activeCls : ""}`}
            >
              Audit
            </Link>
          )}
          <a
            href="/auth/logout"
            className="ml-1 px-3 py-1.5 text-sm uppercase tracking-wide underline decoration-white/40 underline-offset-4 hover:decoration-white"
          >
            Logout
          </a>
        </nav>
      </div>
    </header>
  );
}
