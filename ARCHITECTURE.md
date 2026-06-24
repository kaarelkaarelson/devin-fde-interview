# Architecture — Refund Platform

A **Refund Tool** governed by a separate **Governance Service**. The tool never decides access or moves money on its own — it asks governance, which is the single policy-decision point, secrets holder, identity hub, and audit sink.

```mermaid
flowchart LR
    U["👤 Staff<br/>Agent · Manager · Auditor"]

    subgraph REFUND["Refund Tool — :3000 (Next.js)"]
        RUI["Frontend<br/>Queue · Detail"]
        RSRV["Server<br/>Server Actions + proxy.ts<br/>(holds no secrets)"]
        RDB[("Refund DB — Postgres<br/>customers · accounts<br/>transactions · refund_requests")]
        RUI --> RSRV --> RDB
    end

    subgraph GOV["Governance Service — :3001 (Next.js)"]
        GUI["Frontend<br/>/admin · /audit"]
        GSRV["Server<br/>API routes · Auth0 SDK<br/>Policy Decision Point"]
        GDB[("Governance DB — Postgres<br/>users · policy · audit_log")]
        PROC["Mock Processor<br/>holds PROCESSOR_API_KEY"]
        GUI --> GSRV --> GDB
    end

    A0(["Auth0 — OIDC IdP"])

    U -->|"uses refund tool"| RUI
    U -->|"manager / auditor: /admin · /audit"| GUI

    RSRV -.->|"no session: redirect → /sso/start"| GSRV
    GSRV <-->|"OIDC: /auth/login + /auth/callback (Auth Code + PKCE)"| A0
    GSRV -->|"signed HS256 JWT → refund /sso/consume (sets refund_session cookie)"| RSRV
    RSRV -->|"POST /api/authorize · /api/audit · /api/proxy/execute_refund (x-service-token)"| GSRV
    GSRV -->|"holds key → POST /api/processor/refunds"| PROC
```

### How it works (plain language)
Staff sign in through the Governance SSO hub (OIDC at Auth0); the tool receives a signed JWT and runs on its own session. On every action the tool asks governance **who you are and whether you may** (`/api/authorize`), moves money through governance's **secrets proxy**, and records the event in the shared **audit log** — while managers/auditors use the Governance UI to change roles and review that trail.

### Key architectural decisions (and why)
| Decision | Why |
| --- | --- |
| Two apps, **two separate databases** | Separation of duties: the tool can't read/govern itself or reach governance data. |
| Governance is the **single Policy Decision Point** (`/api/authorize`); tool never decides locally | Centralized, consistent authorization → a role change takes effect **immediately**, no re-login. |
| Tool **holds no secrets**; money moves via governance **proxy → mock processor** | The processor key lives only in governance; the tool's blast radius is contained. |
| **Auth0 (OIDC) via governance only**; short-lived **HS256 JWT** handoff to the tool | One identity provider; the tool gets a verifiable identity without owning auth, and keeps its own httpOnly session. |
| **Append-only `audit_log`** in governance for both apps | One tamper-evident trail of authorize / refund / role-change / login events for compliance. |
| **Roles-only** model + threshold in a **`policy` table** | Simple, demonstrable governance; the approval threshold is editable data, not code. |
| **`x-service-token`** for service-to-service calls | Lightweight trust boundary between the two servers for the prototype. |

### Governance API
`POST /api/authorize` → `{allow, requiresApproval, currentRole}` · `POST /api/audit` (append) · `POST /api/proxy/execute_refund` (runs processor with held key) · `GET /auth/*` (OIDC) · `GET /sso/*` (SSO bridge).

### Scope & caveats (prototype)
- **Out of scope (mocked/static):** real Stripe, field-level PII controls, permission groups, secrets manager.
- **Known caveat:** governance is both an app *and* the SSO hub, so its admin UI shares the single Auth0 session — to act as different users at once, use separate browser profiles.
