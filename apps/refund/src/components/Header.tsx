import Link from "next/link";

export function Header({
  email,
  roleLabel,
}: {
  email: string;
  roleLabel: string | null;
}) {
  return (
    <header className="bg-gradient-to-r from-indigo-700 to-blue-600 text-white shadow-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15 text-lg font-bold">
            ↺
          </span>
          <span className="text-lg font-semibold tracking-tight">
            Refund Tool
          </span>
        </Link>
        <div className="flex items-center gap-4">
          <div className="text-right text-sm">
            <span className="font-medium">{email}</span>
            {roleLabel ? (
              <span className="text-blue-100"> · {roleLabel}</span>
            ) : null}
          </div>
          <a
            href="/logout"
            className="rounded-md bg-white/15 px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-white/25"
          >
            Log out
          </a>
        </div>
      </div>
    </header>
  );
}
