# Architecture — Refund Platform

A **Refund Tool** governed by a separate **Governance Service**. The tool never decides access or moves money on its own — it asks governance, which is the single policy-decision point, secrets holder, identity hub, and audit sink.

```mermaid
flowchart LR
    ADMIN["👤 Admin / Auditor"]

    subgraph GOV["Governance Service · :3001"]
        direction TB
        GUI["Frontend<br/>/admin · /audit"]
        GSRV["Server · Auth0 SDK<br/>Policy Decision Point"]
        GDB[("Governance DB<br/>users · policy<br/>audit_log")]
        PROC["Mock Processor<br/>holds key"]
        GUI --> GSRV --> GDB
        GSRV --> PROC
    end

    AGENT["👤 Agent"]

    subgraph REFUND["Refund Tool · :3000"]
        direction TB
        RUI["Frontend<br/>Queue · Detail"]
        RSRV["Server<br/>Server Actions · proxy<br/>(holds no secrets)"]
        RDB[("Refund DB<br/>refunds · customers<br/>accounts · transactions")]
        RUI --> RSRV --> RDB
    end

    A0(["Auth0<br/>OIDC IdP"])

    ADMIN -->|"admin / audit"| GUI
    AGENT -->|"uses tool"| RUI

    RSRV -.->|"SSO redirect"| GSRV
    GSRV -->|"JWT handoff"| RSRV
    RSRV -->|"API · x-service-token"| GSRV
    GSRV <-->|"OIDC"| A0
```

*Arrow detail:* SSO redirect = refund `→ /sso/start`; JWT handoff = signed HS256 → refund `/sso/consume` (sets `refund_session`); API = the governance endpoints below; OIDC = `/auth/login` + `/auth/callback` (Auth Code + PKCE). Governance's proxy calls the Mock Processor (which holds `PROCESSOR_API_KEY`).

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

### Governance API (refund → governance, header `x-service-token`)
- `POST /api/authorize` → `{ allow, requiresApproval, currentRole }` — the policy decision
- `POST /api/audit` → append one audit event (append-only)
- `POST /api/proxy/execute_refund` → runs the mock processor with the held key
- `POST /api/processor/refunds` — internal, key-guarded mock processor
- **SSO/OIDC:** `GET /sso/start` → `/auth/login` → `/auth/callback` (Auth Code + PKCE) → `/sso/after-login` → refund `GET /sso/consume`

### Scope & caveats (prototype)
- **Out of scope (mocked/static):** real Stripe, field-level PII controls, permission groups, secrets manager.
- **Known caveat:** governance is both an app *and* the SSO hub, so its admin UI shares the single Auth0 session — to act as different users at once, use separate browser profiles.
