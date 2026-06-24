import Link from "next/link";
import { getCurrentUser } from "@/lib/current-user";
import { GovHeader } from "./_components/header";

export const dynamic = "force-dynamic";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const user = await getCurrentUser();

  // ---- Unauthenticated / unprovisioned ----
  if (!user) {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-xl flex-col justify-center px-6 py-16">
        <h1 className="font-serif text-4xl font-bold tracking-tight">
          Governance Service
        </h1>
        <p className="mt-2 text-sm text-zinc-600">
          Policy, user, and audit administration.
        </p>

        {error === "unknown_user" && (
          <div className="mt-6 border-2 border-black bg-zinc-50 p-4">
            <p className="text-sm font-semibold">This email is not provisioned.</p>
            <p className="mt-1 text-sm text-zinc-600">
              Your account authenticated, but no matching user exists in the
              governance directory. Ask an administrator to provision your email,
              then sign in again.
            </p>
          </div>
        )}

        <Link
          href="/auth/login"
          className="mt-8 inline-block w-fit border-2 border-black bg-black px-6 py-2.5 text-sm font-semibold uppercase tracking-wide text-white hover:bg-white hover:text-black"
        >
          Sign in
        </Link>
      </main>
    );
  }

  // ---- Authenticated ----
  const isManager = user.role === "manager";
  const isAuditor = user.role === "auditor";

  return (
    <>
      <GovHeader email={user.email} role={user.role} active="home" />
      <main className="mx-auto w-full max-w-6xl px-6 py-10">
        <h1 className="font-serif text-3xl font-bold tracking-tight">
          Control surfaces
        </h1>
        <p className="mt-1 text-sm text-zinc-600">
          Administer roles and review the append-only governance trail.
        </p>

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {isManager && (
            <Link
              href="/admin"
              className="group border-2 border-black p-6 hover:bg-black hover:text-white"
            >
              <h2 className="font-serif text-xl font-bold">Admin</h2>
              <p className="mt-1 text-sm text-zinc-600 group-hover:text-white/80">
                Manage user roles and view recent activity. Managers only.
              </p>
            </Link>
          )}

          {(isManager || isAuditor) && (
            <Link
              href="/audit"
              className="group border-2 border-black p-6 hover:bg-black hover:text-white"
            >
              <h2 className="font-serif text-xl font-bold">Audit log</h2>
              <p className="mt-1 text-sm text-zinc-600 group-hover:text-white/80">
                Search and filter the append-only audit trail.
              </p>
            </Link>
          )}

          {!isManager && !isAuditor && (
            <div className="border-2 border-dashed border-zinc-300 p-6">
              <h2 className="font-serif text-xl font-bold">No admin access</h2>
              <p className="mt-1 text-sm text-zinc-600">
                Your role ({user.role}) does not grant access to governance
                administration or the audit log.
              </p>
            </div>
          )}
        </div>
      </main>
    </>
  );
}
