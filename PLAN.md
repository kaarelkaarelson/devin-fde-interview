\# Refund Tool + Governance Service — MVP Build Spec

The concrete build plan for the 2-hour prototype. Pairs with `refund-tool-requirements.md` (the app surface) and `governance-service-design.md` (the platform layer).

\---

\## 1. Decisions (locked)

| Area | Choice |

|---|---|

| Repo | pnpm monorepo |

| Apps | Two Next.js apps: `refund` and `governance` |

| Framework version | Next.js 16.2.x, App Router, `src/` directory, `proxy.ts` (not `middleware.ts`) — Next.js 16 is the current stable major |

| Frontend | Tailwind CSS only; hand-rolled components, no component library |

| Auth0 SDK | `@auth0/nextjs-auth0` v4 (>= 4.22, supports the Next.js 16 `proxy.ts` boundary) |

| Cross-app session handoff | Governance mints an HS256 JWT and 302-redirects to refund `/sso/consume?token=...`; refund verifies it and sets an httpOnly session cookie |

| Run target | Local only (Docker); no deploy |

| Database | Docker Postgres, \*\*separate database per app\*\* |

| ORM | Prisma (one schema + client per app) |

| Identity provider | Auth0 (OIDC), real free dev tenant — \*\*the only external account\*\* |

| Auth library | Official Auth0 Next.js SDK, living in the `governance` app only |

| Login topology | `governance` app is the SSO hub; `refund` redirects to it |

| Session trust | Signed JWT, HS256 shared secret (refund verifies identity/session only) |

| Roles | Seeded roles table in the governance DB, mapped by email |

| Authorization | Roles-only MVP: `governance` `/api/authorize` endpoint is the decision point (PDP) |

| Service-to-service auth | Shared bearer token in `x-service-token` header |

| Payment processor | Self-built mock route in `governance`, holds a fake key (no real Stripe) |

| Secrets | `.env` per app (no secrets manager — that's production) |

| Visual identity | Different color schemes per app: refund = blue/indigo operations UI, governance = classical black-and-white admin UI |

External dependencies: Auth0 dev tenant only. Everything else runs locally with Docker Postgres and repo code. Payment processing is mocked inside the governance app.

\## 2. Monorepo layout

\`\`\`

refund-platform/

├─ pnpm-workspace.yaml

├─ docker-compose.yml        # postgres with two databases: refund, governance

├─ apps/

│  ├─ refund/                # Next.js — the tool (port 3000)

│  │  ├─ prisma/             # refund DB schema + seed

│  │  ├─ .env

│  │  └─ .env.example

│  └─ governance/            # Next.js — the platform layer (port 3001)

│     ├─ prisma/             # governance DB schema + seed

│     ├─ .env

│     └─ .env.example

└─ packages/

   └─ contract/              # shared TS types for the 4 calls

\`\`\`

The `refund` app has no Prisma client for the governance DB and holds no processor key. Do not import or query the governance Prisma client from the refund app; call governance APIs instead.

\*\*Two databases in one container.\*\* The official `postgres` image only creates a single database from `POSTGRES_DB`. Create both `refund` and `governance` databases via an init script mounted at `/docker-entrypoint-initdb.d/` (e.g. `db/init/01-create-databases.sql` containing `CREATE DATABASE refund;` and `CREATE DATABASE governance;`). This runs once on first container start; `docker compose down -v` clears it for a clean re-init.

\*\*Two Prisma clients in one repo.\*\* Each app's `schema.prisma` must set a distinct generator `output` path (e.g. `apps/refund/src/generated/prisma` and `apps/governance/src/generated/prisma`) so the two clients never collide on the default `node_modules/.prisma/client` location. Import each app's client from its own generated path.

Root scripts:

\- `pnpm dev` starts both apps together: `refund` on `http://localhost:3000` and `governance` on `http://localhost:3001`.

\- `pnpm db:reset` resets/migrates/seeds both app databases.

\## 3. App visual distinction

The two apps must look intentionally different it's easy to differentiate between them without reading the URL.

\- `refund` app: blue/indigo operations UI, labeled \*\*Refund Tool\*\* in the header, optimized for queue/detail workflow.

\- `governance` app: classical black-and-white admin UI, labeled \*\*Governance Service\*\* in the header, optimized for policy/user controls and audit visibility.

\- Keep shared layout primitives if useful, but do not reuse the same primary color, header treatment, or empty-state styling across both apps.

\## 4. Refund app screens

Keep the Refund Tool UI small.

\- Queue screen: table of refund requests with status, customer, amount, reason, and date columns.

\- Queue filter: one status dropdown with All, Requested, Pending approval, Completed, and Rejected.

\- Detail screen: one refund request with linked transaction, account ending in last 4, amount, reason, evidence link, and role/status-appropriate action buttons.

\## 5. Databases (separate per app)

One Postgres container, two logical databases.

\*`governance` DB\*\* (owned by the governance app)

\- `users` — id, email, name, auth0_sub, role `agent` | `manager` | `auditor`)

\- `policy` — key, value (seed `approval_threshold` = `500`); the live rule the `/api/authorize` endpoint reads

\- `audit_log` — id, created_at, actor_email, actor_role, source_app `refund` | `governance`), action, decision `allowed` | `denied` | `changed` | `info`), target_type `refund` | `user` | `policy` | `pii` | `audit`), target_id, refund_id, customer_id, amount, from_state, to_state, reason, request_path, metadata_json (append-only; no update/delete path)

\*`refund` DB\*\* (owned by the refund app)

\- `customers` — id, name, email, account_number (stored full, masked at render)

\- `accounts` — id, customer_id, balance, status

\- `transactions` — id, account_id, amount, merchant, created_at

\- `refund_requests` — id, transaction_id, customer_id, amount, reason, evidence_url, status, requested_by, approved_by, decided_at, created_at

The approval threshold lives in the governance DB as seeded policy, and user roles are changeable from a minimal governance admin page (section 13). The `/api/authorize` endpoint reads the threshold from `policy` and the current role from `users`. Live threshold editing is deferred.

\## 6. Demo seed data guidance

Generate enough data to make the refund queue feel real without requiring a large dataset. Seed data should be deterministic and resettable.

\*\*Governance seed\*\*

\- Create exactly three demo users mapped by email: `agent@example.com` as `agent`, `manager@example.com` as `manager`, and `auditor@example.com` as `auditor`.

\- Create matching Auth0 database users with the same emails in the tenant's database connection. If different Auth0 emails are used, update the governance seed emails to match exactly.

\- Seed Auth0 users through a small Management API script rather than manual dashboard entry, tagging them with `app_metadata.is_test_user = true` and their demo role so setup is reproducible:

\`\`\`ts

await auth0.users.create({

  connection: "Username-Password-Authentication",

  email: "[agent@example.com](mailto:agent@example.com)",

  password: process.env.TEST_USER_PASSWORD!,

  email_verified: true,

  app_metadata: {

    role: "agent",

    is_test_user: true,

  },

})

\`\`\`

\- Use `TEST_USER_PASSWORD=Password123!` for the local demo only.

\- Seed `policy.approval_threshold = 500`.

\- Start `audit_log` empty on reset, so the demo trail only shows actions performed during the run.

\*\*Refund seed\*\*

\- Generate 6-12 realistic customers/accounts/transactions and about 12 refund requests.

\- Include a mix of amounts below and above the threshold, with enough variety that the queue does not look synthetic.

\- Include at least:

  - several `requested` refunds below `$500` for routine Support Agent processing

  - several `requested` refunds above `$500` that route to approval

  - one high-value `pending_approval` refund above `$500` reserved for the role-flip demo

  - one `completed` refund and one `rejected` refund for queue realism

\- Use realistic but fake names, merchants, reasons, dates, and account numbers. No real customer data.

\*\*Reset behavior\*\*

\- Provide one root command, `pnpm db:reset`, that restores both apps to the default demo state: users restored to original roles, threshold restored to `500`, refund statuses reset, and audit log emptied.

\- `pnpm db:reset` assumes Docker Postgres is already running and should run both apps' Prisma reset/migrate/seed steps under the hood. Evaluators should not need to know or run app-specific database commands.

\- The primary role-flip demo should work immediately after reset without manually creating records.

\## 7. Roles and permissions

Keep internal role values simple, but show human-readable labels in both apps.

| Internal role | UI label | Permissions |

|---|---|---|

| `agent` | Support Agent | View all seeded refunds; process refunds up to the current policy threshold; cannot approve high-value refunds; cannot access governance pages |

| `manager` | Manager | Inherits Support Agent permissions; can approve refunds above the policy threshold; can access `/admin` and `/audit`; can change user roles |

| `auditor` | Auditor | Read-only refund queue/detail and audit context with the same customer/refund visibility as managers for compliance review; can access `/audit` only; cannot access `/admin`; cannot process, approve, or change governance settings |

For this MVP, authorization is roles-only: a user has exactly one governance role, and that role maps directly to allowed refund, audit, user, and policy actions. All seeded users can view the same refund queue once authenticated. App-level access management, permission groups/resource groups, field-level PII controls, and user deactivation/offboarding are intentionally deferred; the demo focuses on role, policy, basic account masking, and audit behavior.

\## 8. Refund lifecycle

Keep the refund state machine simple and demo-friendly. Rejection is terminal. There is no reopen flow, reason modal, or multi-step approval history in the MVP.

| Current status | Actor | Action | Amount | Governance result | New status |

|---|---|---|---|---|---|

| `requested` | Support Agent | Process | `<= threshold` | allowed | `completed` |

| `requested` | Support Agent | Process | `> threshold` | requires approval | `pending_approval` |

| `requested` | Support Agent | Reject | any | allowed | `rejected` |

| `requested` | Manager | Process | any | allowed | `completed` |

| `requested` | Manager | Reject | any | allowed | `rejected` |

| `pending_approval` | Manager | Approve | any | allowed | `completed` |

| `pending_approval` | Manager | Reject | any | allowed | `rejected` |

| `pending_approval` | Support Agent | Approve or Reject | any | denied | unchanged |

| `completed` | anyone | any action | any | denied/no-op | unchanged |

| `rejected` | anyone | any action | any | denied/no-op | unchanged |

Manager approval immediately executes the refund through the governance proxy/mock processor and completes it. Support Agent rejection is allowed even for high-value `requested` refunds because rejection prevents money movement; approval/processing remains governed by threshold and manager role.

Audit expectations for the lifecycle:

\- Support Agent processes a below-threshold refund: log `authorize.allowed`, then `refund.processed`.

\- Support Agent processes an above-threshold refund: log `authorize.allowed`, then `refund.sent_to_approval`; the refund moves to `pending_approval`.

\- Manager approves a `pending_approval` refund: log `authorize.allowed`, then `refund.approved`; the mock processor runs and the refund becomes `completed`.

\- Any denied mutation attempt logs `authorize.denied` and leaves the refund unchanged.

\## 9. Auth flow (login via the hub)

\`\`\`mermaid

sequenceDiagram

    actor User

    participant RA as Refund App :3000

    participant GS as Governance App :3001

    participant A0 as Auth0

    User-&gt;&gt;RA: visit (no session)

    RA-&gt;&gt;GS: redirect /auth/login?returnTo=<http://localhost:3000>

    GS-&gt;&gt;A0: OIDC authorize

    A0--&gt;&gt;User: hosted login page

    User-&gt;&gt;A0: credentials

    A0--&gt;&gt;GS: code, then tokens (identity)

    GS-&gt;&gt;GS: confirm user exists in governance DB

    GS--&gt;&gt;RA: redirect back with signed JWT (sub, email, exp)

    RA-&gt;&gt;RA: verify JWT (HS256 shared secret), set session cookie

    RA-&gt;&gt;GS: ask /api/authorize for current role/action state on page load and actions

\`\`\`

Auth0 establishes identity. The signed JWT lets the refund app establish a local session, but it is not the source of truth for role or permission state. The refund app asks governance for the current role/action decision on page load and before every protected action, so a governance role change takes effect immediately without logout/login.

\*\*Concrete handoff mechanics (locked).\*\* The Auth0 SDK owns `/auth/login`, `/auth/logout`, and `/auth/callback` inside the governance app and uses its own internal `returnTo`, so it cannot redirect cross-origin to the refund app on its own. Bridge it with one custom governance route plus one custom refund route:

1\. \*\*Refund detects no session\*\* and 302-redirects the browser to governance `GET /sso/start?returnTo=http://localhost:3000` (a custom governance route). `returnTo` must be validated against an allowlist of known refund origins to prevent open-redirect.

2\. \*\*`/sso/start` kicks off Auth0 login\*\* by redirecting to the SDK's `/auth/login`, stashing the original `returnTo` (e.g. in a short-lived signed cookie or the SDK login `returnTo` pointing back to a governance bounce route).

3\. \*\*Auth0 authenticates\*\* and the SDK completes at `/auth/callback`, establishing the governance session. Use the SDK's `onCallback` hook (or land on a governance bounce route after callback) to: look up the user's email in the governance `users` table (reject if absent), mint an HS256 JWT with claims `{ sub, email, exp }` signed with `JWT_SHARED_SECRET` (short expiry, e.g. 5 min — it is a one-time handoff token, not the long-lived session), then 302-redirect to the refund consume route.

4\. \*\*Refund `GET /sso/consume?token=...`\*\* (custom refund route) verifies the JWT (HS256, shared secret, exp), and on success sets an httpOnly, SameSite=Lax session cookie scoped to the refund app, then redirects to the originally requested refund page. The handoff token is single-use in effect (short exp); the refund session cookie carries identity only — never role.

Note: the token rides in a query param across `localhost` ports for the prototype. Keep its expiry short and never log full request URLs containing it. Refund's `proxy.ts` treats `/sso/consume` as a public route; all other refund pages require the session cookie.

\## 10. The four-call interface (concrete)

All `/api/*` calls below require header `x-service-token: $GOVERNANCE_SERVICE_TOKEN`. The refund app never decides access locally; it asks.

| Endpoint (governance app) | Body | Returns |

|---|---|---|

| `GET /auth/login` , `GET /auth/callback` | — | Auth0 Next.js SDK (v4) handles OIDC and establishes the governance session |

| `GET /sso/start?returnTo=` (governance) | — | Custom bridge route: validates `returnTo` against the refund-origin allowlist, kicks off Auth0 login |

| `GET /sso/consume?token=` (refund) | — | Custom refund route: verifies the HS256 handoff JWT, sets the refund httpOnly session cookie, redirects to the requested page |

| `POST /api/authorize` | `{ actorEmail, action, amount }` | `{ allow, requiresApproval, reason, currentRole }` |

| `POST /api/proxy/execute_refund` | `{ refundId, amount }` | `{ status, processorId }` (calls mock processor with held key) |

| `POST /api/audit` | `{ actorEmail, role, action, refundId, fromState, toState, detail }` | `{ ok }` |

| `POST /api/processor/refunds` (internal) | `{ amount }`, requires `PROCESSOR_API_KEY` | `{ status, id }` |

| `GET /admin` + `POST /api/admin/users/:id` | `{ role }` | governance admin page: change a user's role |

| `GET /audit` | filters/search params | shared manager/auditor audit log page |

Policy in `/api/authorize`: look up the current role by `actorEmail`, read the threshold from the `policy` table; `agent` may process when `amount <= threshold`, `agent` process over threshold returns `requiresApproval=true`, and `agent` may reject `requested` refunds at any amount; `manager` inherits agent permissions and may approve or reject `pending_approval` refunds; `auditor` is read-only and may do none of the mutation actions. Return `currentRole` and a display label `Support Agent`, `Manager`, `Auditor`) so the refund app can display the actor's live role in its header and adjust visible actions after a governance change. Every deny is written to `audit_log`.

\### Audit log page

Add a dedicated `GET /audit` page in the governance app, visible to `manager` and `auditor`. Managers use it as a governance/admin review surface; auditors use it as their primary compliance surface. Auditors can filter and inspect events, but cannot mutate users, policy, refunds, or audit rows.

Default view: last 24 hours, newest first; if that would be empty in demo data, fall back to all demo data. Also keep a small recent activity panel on `/admin` with the last 5-10 events and no filters.

Must-have filters:

\- Search box: free-text across actor email, refund ID, customer ID, action, reason, and detail/metadata.

\- Date range: Last 24 hours and All demo data.

\- Actor: `agent@example.com`, `manager@example.com`, `auditor@example.com`, current admin.

\- Action: `authorize.denied`, `authorize.allowed`, `refund.processed`, `refund.approved`, `refund.rejected`, `refund.sent_to_approval`, `user.role_changed`, `audit.viewed`.

Table columns: time, actor, role at time, action, decision, refund ID, amount, detail.

Row detail drawer is deferred; keep the MVP audit page to a scannable table plus basic filters.

Log both business events and governance/admin events in the same append-only trail: authorization decisions, refund state changes, role changes, and `audit.viewed` once when a manager/auditor opens the audit page. Do not log every filter/search interaction. CSV export is deferred.

\## 11. Env vars

Include one `.env.example` per app because the monorepo contains two independently configured Next.js apps. `apps/refund/.env.example` and `apps/governance/.env.example` must list the exact keys below with safe placeholder values, so a reviewer can copy each file to `.env` and run both apps locally.

\*\*apps/refund/.env\*\*

\`\`\`

APP_BASE_URL=<http://localhost:3000>

REFUND_DATABASE_URL=postgresql://...:5432/refund

GOVERNANCE_BASE_URL=<http://localhost:3001>

GOVERNANCE_SERVICE_TOKEN=dev-service-token

JWT_SHARED_SECRET=dev-jwt-secret

\`\`\`

\*\*apps/governance/.env\*\*

\`\`\`

APP_BASE_URL=<http://localhost:3001>

REFUND_BASE_URL=<http://localhost:3000>   # SSO redirect target + returnTo allowlist for /sso/start

GOVERNANCE_DATABASE_URL=postgresql://...:5432/governance

AUTH0_DOMAIN=YOUR\_[TENANT.us.auth0.com](http://TENANT.us.auth0.com)

AUTH0_ISSUER=<https://YOUR_TENANT.us.auth0.com>

AUTH0_CLIENT_ID=...

AUTH0_CLIENT_SECRET=...

AUTH0_SECRET=...                # 64-char random string for session cookie encryption

JWT_SHARED_SECRET=dev-jwt-secret

GOVERNANCE_SERVICE_TOKEN=dev-service-token

PROCESSOR_API_KEY=fake-processor-key

REFUND_APPROVAL_THRESHOLD=500   # seed default only; the live value lives in the policy table

\`\`\`

For Auth0, the real local `.env` should include `AUTH0_DOMAIN`, `AUTH0_CLIENT_ID`, `AUTH0_CLIENT_SECRET`, and `AUTH0_SECRET` from the Auth0 app setup. Do not commit those values; the committed `.env.example` files should keep placeholders only.

`PROCESSOR_API_KEY` exists only here. The refund app should not contain or reference this variable.

\## 12. Task order

Sequenced so the easy wins land first and the governance seams come together as a unit. Take notes on where Devin needs steering — that's your maintenance-burden evidence.

1\. \*\*Scaffold\*\* (15). pnpm workspace, two Next.js apps, `packages/contract`, `docker-compose` with two DBs, two Prisma schemas + clients.

2\. \*\*Refund data + seed\*\* (10). Follow section 6 seed guidance: realistic fake customers/accounts/transactions and \~12 refund requests with below-threshold, above-threshold, pending approval, completed, and rejected examples.

3\. \*\*Governance data + seed\*\* (10). Follow section 6 seed guidance: three demo users, matching Auth0 test users via the Management API seed script, `approval_threshold=500`, empty `audit_log`, and a reset command that restores the default demo state.

4\. \*\*SSO hub\*\* (25). Official Auth0 Next.js SDK in governance, `/auth/login` + user lookup, issue HS256 identity/session JWT to the refund app after callback/session resolution.

5\. \*\*Refund session\*\* (15). JWT verify + middleware; redirect to the hub when unauthenticated; do not cache role as authoritative.

6\. \*\*Governance API\*\* (20). `/api/authorize` (threshold from `policy` + current role policy), `/api/audit` (append-only business + governance events), service-token guard, contract types.

7\. \*\*Refund queue + actions\*\* (20). Queue/detail screens from section 4 plus Process, Reject, and Approve actions following the section 8 lifecycle; page load and each action call `/api/authorize` for live role/action state → on allow, `/proxy` if money moves → `/audit`. Role hides buttons \*and\* server enforces.

8\. \*\*Governance admin + audit pages\*\* (12). `/admin`: users list with a role dropdown and recent activity panel. `/audit`: shared manager/auditor page with search, date/actor/action filters and a scannable table. This is what lets you flip behavior live in the demo and immediately see the governance trail.

9\. \*\*Mock processor + proxy\*\* (10). `/api/processor/refunds` holding the fake key; `/proxy/execute_refund` calls it; wire refund execution through it.

10\. \*\*Basic account masking\*\* (5). Store full fake account numbers in seed data, but render only the last 4 digits in the Refund Tool UI (for example `•••• 4482`). No reveal button, no `/api/reveal`, no field-level PII permission system.

11\. \*\*Distinct app styling + README + app env examples + screenshots\*\* (5). Make `refund` visually blue/indigo and operations-focused; make `governance` classical black-and-white and admin-focused, with visible app names in the header. Include both `apps/refund/.env.example` and `apps/governance/.env.example`, plus README setup steps that say to copy each example to `.env` and run: `pnpm install`, `docker compose up -d`, `pnpm db:reset`, `pnpm dev`. `pnpm dev` must start both apps from the repo root.

\*\*Cut order if you run long:\*\* drop step 10 first (assert masking verbally); then degrade step 8 to \*\*Prisma Studio\*\* (ships with Prisma, zero build — you edit the user's role right on screen) or a SQL update, which still delivers the governance-flip demo with less polish; then stub step 9 to a no-op (keep the fake key in governance env so the secrets-proxy point survives). Never cut steps 4, 6, or 7, or the ability to change a governance value live.

\### Verification

No automated test suite is in scope for the prototype. Treat the following as the acceptance bar before calling the build done:

\- \*\*Per app:\*\* `pnpm --filter <app> typecheck` (or `tsc --noEmit`), lint, and `pnpm --filter <app> build` all pass for both `refund` and `governance`.

\- \*\*Cold start:\*\* from a clean checkout, `pnpm install` → `docker compose up -d` → `pnpm db:reset` → `pnpm dev` brings both apps up with no errors.

\- \*\*Demo script as acceptance test:\*\* both demo flows in section 13 (baseline process + the live role-flip) run end-to-end after a single `pnpm db:reset`, and the corresponding `authorize.*` / `refund.*` / `user.role_changed` rows appear on `/audit`.

\- \*\*Negative checks:\*\* a denied action (agent approving a `pending_approval` refund) leaves the refund unchanged and writes one `authorize.denied` row; the refund app never reads role from its session cookie.

\## 13. Demo plan

\### 13.1 Usability flow (30–60 seconds)

Baseline flow:

1\. Visit the refund app → redirected to the real Auth0 login (SSO) → sign in as `manager@example.com`.

2\. Land on the refund queue. Open a `requested` item ≤ $500.

3\. Click \*\*Process\*\* → status flips to `completed`, the mock processor runs, an audit row appears.

\### 13.2 Role change flow

Role change flow:

1\. Sign in as `agent@example.com`.

2\. Open a &gt; $500 `pending_approval` refund. Header shows `agent@example.com · Support Agent`; \*\*Approve\*\* is not available.

3\. In the governance app `/admin`, switch `agent@example.com` from `agent` to `manager`.

4\. Reload the same refund page without logging out. The refund app calls governance again; header shows `agent@example.com · Manager`; \*\*Approve\*\* is available.

5\. Click \*\*Approve\*\*. Refund completes through the mock processor and audit logs show the denied/allowed/business events.

Auditor flow:

1\. Sign in as `auditor@example.com`.

2\. Open the refund app. Header shows `auditor@example.com · Auditor`; refund pages are read-only.

3\. Open governance `/audit`. The audit table is searchable/filterable and opening the page writes one `audit.viewed` event.

\## 14. Future work

Out of scope for this MVP:

\- Permission groups and resource groups.

\- App-level access management across multiple internal tools.

\- Secrets manager and credential rotation.

\- Source control and review workflow for policy changes.

\- Tamper-evident audit retention.

\- CSV audit export.

\- SCIM role sync and user deactivation/offboarding.

\- Live policy editing for thresholds and other rules.

Future governance model: roles can later generalize into permission groups and resource groups, so users can belong to groups and groups can receive actions on apps/resources.

\## Appendix A. Auth0 setup notes for this build

Use the official Auth0 Next.js SDK in `apps/governance` only. The `refund` app uses the signed JWT for identity/session only; role and permission state still come from `/api/authorize`.

\*\*Auth0 dashboard configuration\*\*

\- Application type: Regular Web Application.

\- Token Endpoint Auth Method: `client_secret_post`.

\- Tenant/domain: `dev-cqyahfdwne7r6g02.us.auth0.com`.

\- Client ID: `UMArgRNTotJMY7guTJPgKlsfXepMjMpD`.

\- Allowed Callback URLs: `http://localhost:3001/auth/callback`.

\- Allowed Logout URLs: `http://localhost:3001`.

\- Allowed Web Origins: `http://localhost:3001`.

\*\*Auth0 demo users\*\*

\- Use Auth0's built-in database connection and seed three users through the Management API.

\- Create: `agent@example.com`, `manager@example.com`, and `auditor@example.com`.

\- Use the shared local demo password `Password123!`; keep it out of committed `.env.example` files.

\- The governance DB seed must use the exact same email addresses. Roles come from the governance DB, not Auth0 roles/groups/claims.

\- If the tenant requires email verification or different real inboxes, use valid plus-addresses instead (for example `yourname+agent@gmail.com`) and update the governance seed emails to match.

\*\*Install and wire the SDK in `apps/governance`\*\*

\`\`\`bash

pnpm --filter governance add @auth0/nextjs-auth0

\`\`\`

Create `apps/governance/src/lib/auth0.ts` (this build uses the `src/` directory):

\`\`\`ts

import { Auth0Client } from "@auth0/nextjs-auth0/server";

export const auth0 = new Auth0Client();

\`\`\`

Add the SDK boundary at the governance app root. \*\*This build targets Next.js 16, so use `proxy.ts` (not `middleware.ts`)\*\* with the exported function named `proxy`, placed at `apps/governance/src/proxy.ts`. `middleware.ts` is deprecated for the Node runtime in Next.js 16:

\`\`\`ts

import { auth0 } from "./lib/auth0";

export async function proxy(request: Request) {

  return await auth0.middleware(request);

}

export const config = {

  matcher: \[

    "/((?!\_next/static|\_next/image|favicon.ico|sitemap.xml|robots.txt).\*)",

  \],

};

\`\`\`

The refund app gets its own `apps/refund/src/proxy.ts` that gates pages on the session cookie and treats `/sso/consume` as a public route (see section 9).

The SDK mounts `/auth/login`, `/auth/logout`, and `/auth/callback` under the governance app. Callback handling (via the SDK `onCallback` hook or a post-callback bounce route) should look up the user's email in the governance DB, sign the short-lived HS256 handoff JWT, and redirect to the refund `/sso/consume` route as described in section 9.

\*\*Env handling\*\*

\- Real values go only in `apps/governance/.env`.

\- `apps/governance/.env.example` keeps placeholders for `AUTH0_DOMAIN`, `AUTH0_CLIENT_ID`, `AUTH0_CLIENT_SECRET`, and `AUTH0_SECRET`.

\- Use `AUTH0_DOMAIN=dev-cqyahfdwne7r6g02.us.auth0.com` and `AUTH0_CLIENT_ID=UMArgRNTotJMY7guTJPgKlsfXepMjMpD` locally for this Auth0 app.

\- Generate `AUTH0_SECRET` with `openssl rand -hex 32`.

\- Never expose Auth0 secrets to `NEXT_PUBLIC_*` vars or the refund app.