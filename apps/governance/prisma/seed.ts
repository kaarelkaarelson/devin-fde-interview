import { PrismaClient } from "../src/generated/prisma";

const prisma = new PrismaClient();

// ---------------------------------------------------------------------------
// Governance seed (PLAN.md §5/§6/§7, Appendix A).
//
// Idempotent by design so `pnpm db:reset` always restores the default demo
// state: the audit_log is emptied, and users + policy are upserted so roles
// and the threshold return to their defaults on every run.
// ---------------------------------------------------------------------------

// Exactly three demo users, mapped by email to a single governance role.
// Valid role values are exactly: "agent" | "manager" | "auditor" (PLAN.md §7).
// Emails must match the Auth0 database users seeded via the Management API
// script (Appendix A); roles come from this DB, never from Auth0.
const users: { email: string; name: string; role: string }[] = [
  { email: "agent@example.com", name: "Avery Agent", role: "agent" },
  { email: "manager@example.com", name: "Morgan Manager", role: "manager" },
  { email: "auditor@example.com", name: "Aubrey Auditor", role: "auditor" },
];

// Live policy rule read by /api/authorize. `value` is a String column; the
// threshold is stored as the string "500" (PLAN.md §5/§6).
const APPROVAL_THRESHOLD = "500";

async function main() {
  // 1. Start the audit_log empty so the demo trail only shows actions
  //    performed during the run (PLAN.md §6). Append-only in the app, but the
  //    seed clears it on reset.
  await prisma.auditLog.deleteMany();

  // 2. Upsert the three demo users keyed on email so re-running restores the
  //    original roles/names without creating duplicates. auth0_sub is left
  //    null — it is optional and not required for the role mapping.
  for (const u of users) {
    await prisma.user.upsert({
      where: { email: u.email },
      update: { name: u.name, role: u.role },
      create: { email: u.email, name: u.name, role: u.role, auth0Sub: null },
    });
  }

  // 3. Upsert the approval threshold policy so it is always restored to 500.
  await prisma.policy.upsert({
    where: { key: "approval_threshold" },
    update: { value: APPROVAL_THRESHOLD },
    create: { key: "approval_threshold", value: APPROVAL_THRESHOLD },
  });

  // 4. One-line summary.
  const [userCount, policyCount, auditCount, threshold] = await Promise.all([
    prisma.user.count(),
    prisma.policy.count(),
    prisma.auditLog.count(),
    prisma.policy.findUnique({ where: { key: "approval_threshold" } }),
  ]);

  console.log(
    `Governance seed complete: ${userCount} users, ${policyCount} policy rows (approval_threshold=${threshold?.value}), ${auditCount} audit_log rows.`,
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
