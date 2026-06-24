# Refund Platform

A two-app prototype showing a **Refund Tool** governed by a separate **Governance
Service**. The refund app never decides access locally — it asks governance for every
authorization decision, routes money movement through a governance secrets-proxy, and
writes to a governance-owned audit trail. A live role change in governance takes effect
in the refund app on the next page load, without logging out.

See [`PLAN.md`](./PLAN.md) for the full spec and [`AGENTS.md`](./AGENTS.md) for
architecture notes.

## Architecture

| App | Port | Role |
| --- | --- | --- |
| `apps/refund` | 3000 | The Refund Tool (blue/indigo operations UI). Owns the `refund` DB. Holds no secrets. |
| `apps/governance` | 3001 | Governance Service (black-and-white admin UI). SSO hub, policy decision point (`/api/authorize`), audit sink, mock payment processor. Owns the `governance` DB and all secrets. |
| `packages/contract` | — | Shared TypeScript types for the cross-app interface. |

- **Identity:** Auth0 (OIDC) via the governance app only.
- **Session handoff:** governance mints a short-lived HS256 JWT after login and redirects to the refund app's `/sso/consume`, which sets an httpOnly session cookie (identity only — never role).
- **Authorization:** roles-only. `agent` (Support Agent), `manager` (Manager), `auditor` (Auditor). The approval threshold lives in the governance `policy` table.

## Prerequisites

- Node 20+ and pnpm
- Docker (for local Postgres)
- An Auth0 dev tenant (a Regular Web Application). The client ID/domain are pre-filled in `apps/governance/.env`; you must supply `AUTH0_CLIENT_SECRET`.

## Setup

```bash
# 1. Install
pnpm install

# 2. Configure env (copy examples, then fill in the Auth0 client secret)
cp apps/refund/.env.example apps/refund/.env
cp apps/governance/.env.example apps/governance/.env
#   -> edit apps/governance/.env: set AUTH0_CLIENT_SECRET and AUTH0_SECRET
#      (generate a secret with: openssl rand -hex 32)

# 3. Start Postgres (creates the `refund` and `governance` databases)
docker compose up -d

# 4. Reset + migrate + seed both databases
pnpm db:reset

# 5. Run both apps
pnpm dev
```

- Refund Tool: http://localhost:3000
- Governance Service: http://localhost:3001

`pnpm dev` runs both apps together. `pnpm db:reset` restores the default demo state
(roles reset, threshold = 500, refund statuses reset, audit log emptied).

## Auth0 setup

Configure the Auth0 application (Regular Web App, Token Endpoint Auth Method
`client_secret_post`):

- Allowed Callback URLs: `http://localhost:3001/auth/callback`
- Allowed Logout URLs: `http://localhost:3001`
- Allowed Web Origins: `http://localhost:3001`

Create three database-connection users with these exact emails (the governance seed
maps roles by email): `agent@example.com`, `manager@example.com`,
`auditor@example.com`. You can seed them via the Management API:

```bash
pnpm --filter governance seed:auth0   # uses TEST_USER_PASSWORD from apps/governance/.env
```

> If your tenant requires unique real inboxes, use plus-addressing (e.g.
> `you+agent@gmail.com`) and update the emails in `apps/governance/prisma/seed.ts` to match.

## Demo flows

After `pnpm db:reset`:

1. **Process:** sign in as `manager@example.com`, open a `requested` refund ≤ $500, click **Process** → it completes through the mock processor and an audit row appears.
2. **Live role flip:** sign in as `agent@example.com`, open a `> $500` `pending_approval` refund — **Approve** is hidden. In governance `/admin`, change `agent@example.com` to `manager`. Reload the refund page (no logout) — **Approve** now appears. Approve it; the audit trail shows the denied/allowed/business events.
3. **Auditor:** sign in as `auditor@example.com` — refund pages are read-only; governance `/audit` is searchable and opening it logs one `audit.viewed`.

## Useful commands

```bash
pnpm dev                              # both apps
pnpm build                            # build both apps
pnpm typecheck                        # typecheck both apps
pnpm db:reset                         # reset + seed both DBs
pnpm --filter refund dev              # one app only
```
