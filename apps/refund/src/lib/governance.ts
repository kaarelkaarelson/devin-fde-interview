import {
  SERVICE_TOKEN_HEADER,
  type AuthorizeRequest,
  type AuthorizeResponse,
  type AuditRequest,
  type ExecuteRefundRequest,
  type ExecuteRefundResponse,
} from "@refund-platform/contract";

const base = () => process.env.GOVERNANCE_BASE_URL ?? "http://localhost:3001";

function headers() {
  return {
    "content-type": "application/json",
    [SERVICE_TOKEN_HEADER]: process.env.GOVERNANCE_SERVICE_TOKEN ?? "",
  };
}

// All cross-app calls go through here. The refund app never decides access
// locally — it asks governance.
export async function authorize(
  body: AuthorizeRequest
): Promise<AuthorizeResponse> {
  const res = await fetch(`${base()}/api/authorize`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify(body),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`authorize failed: ${res.status}`);
  return res.json();
}

export async function executeRefund(
  body: ExecuteRefundRequest
): Promise<ExecuteRefundResponse> {
  const res = await fetch(`${base()}/api/proxy/execute_refund`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify(body),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`execute_refund failed: ${res.status}`);
  return res.json();
}

export async function audit(body: AuditRequest): Promise<void> {
  await fetch(`${base()}/api/audit`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify(body),
    cache: "no-store",
  }).catch(() => {
    /* auditing must not block the user action */
  });
}
