# Refund Platform — agent notes

pnpm monorepo with two Next.js 16 apps that demonstrate a refund tool governed by a
separate governance service. Full spec in `PLAN.md`. Read it before implementing.

## Layout

- `apps/refund` — the Refund Tool (port 3000). Blue/indigo operations UI. Owns the `refund` DB.
- `apps/governance` — the Governance Service (port 3001). Black-and-white admin UI. Owns the `governance` DB, holds all secrets, is the SSO hub + policy decision point.
- `packages/contract` — shared TS types for the cross-app interface. Import as `@refund-platform/contract`.
- `db/init` — Postgres init SQL that creates both databases on first container start.

The refund app must NEVER import the governance Prisma client, query the governance DB,
or hold the processor key. It calls governance HTTP APIs instead.

## Commands (run from repo root unless noted)

- `pnpm install` — install all workspaces.
- `docker compose up -d` — start Postgres (creates `refund` + `governance` DBs).
- `pnpm db:reset` — reset + push schema + seed BOTH app DBs (assumes Postgres running).
- `pnpm dev` — run both apps together (refund :3000, governance :3001).
- `pnpm --filter <refund|governance> typecheck` — `tsc --noEmit` for one app.
- `pnpm --filter <refund|governance> build` — prisma generate + next build.

## Stack & conventions

- Next.js **16** (App Router, `src/` dir, Turbopack off). React 19. Tailwind CSS v4 (no component library).
- TypeScript strict. Prefer Server Components; use `"use client"` only when needed (interactivity).
- Prisma v6, one schema + client per app. Each generates to `src/generated/prisma` (gitignored). Import the client from `@/generated/prisma`.
- JWT handoff uses `jose` (HS256), Node runtime.

## Next.js 16 gotchas (these differ from older Next!)

- `cookies()`, `headers()`, `draftMode()` from `next/headers` are **async** — `const c = await cookies()`.
- Route segment `params` and `searchParams` are **Promises** — `const { id } = await params`.
- Middleware is renamed to **`proxy.ts`** (at `src/proxy.ts`), exporting a function named `proxy`. Node runtime by default; do not set the `runtime` config there.
- Route Handlers live in `src/app/api/.../route.ts` exporting `GET`/`POST` etc. Signature: `(req: NextRequest, ctx: { params: Promise<{...}> })`.
- Proxy alone is not a security boundary — also enforce auth/authorization inside route handlers and server actions.
- When unsure about an API, read `apps/<app>/node_modules/next/dist/docs/` — this Next version has breaking changes vs training data.

## Env

- Per-app `.env` (copy from `.env.example`). Real Auth0 + secrets only in `apps/governance/.env`.
- Shared secrets (`JWT_SHARED_SECRET`, `GOVERNANCE_SERVICE_TOKEN`) must match across both `.env` files.
