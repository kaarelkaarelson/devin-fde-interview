// Shared contract types for the governance <-> refund interface.
// Both apps import from "@refund-platform/contract".

// ---- Roles ----
export type Role = "agent" | "manager" | "auditor";

export const ROLE_LABELS: Record<Role, string> = {
  agent: "Support Agent",
  manager: "Manager",
  auditor: "Auditor",
};

// ---- Refund lifecycle ----
export type RefundStatus =
  | "requested"
  | "pending_approval"
  | "completed"
  | "rejected";

export const REFUND_STATUS_LABELS: Record<RefundStatus, string> = {
  requested: "Requested",
  pending_approval: "Pending approval",
  completed: "Completed",
  rejected: "Rejected",
};

// Actions a refund actor can attempt. Used by /api/authorize.
export type RefundAction = "process" | "approve" | "reject";

// ---- POST /api/authorize ----
export interface AuthorizeRequest {
  actorEmail: string;
  action: RefundAction;
  amount: number;
}

export interface AuthorizeResponse {
  allow: boolean;
  requiresApproval: boolean;
  reason: string;
  currentRole: Role | null;
  roleLabel: string | null;
}

// ---- POST /api/proxy/execute_refund ----
export interface ExecuteRefundRequest {
  refundId: string;
  amount: number;
}

export interface ExecuteRefundResponse {
  status: "succeeded" | "failed";
  processorId: string;
}

// ---- POST /api/audit ----
export type AuditAction =
  | "authorize.allowed"
  | "authorize.denied"
  | "refund.processed"
  | "refund.approved"
  | "refund.rejected"
  | "refund.sent_to_approval"
  | "user.role_changed"
  | "audit.viewed"
  | "auth.login";

export type AuditDecision = "allowed" | "denied" | "changed" | "info";

export interface AuditRequest {
  actorEmail: string;
  role: Role | null;
  action: AuditAction;
  decision?: AuditDecision;
  refundId?: string | null;
  targetId?: string | null;
  customerId?: string | null;
  amount?: number | null;
  fromState?: string | null;
  toState?: string | null;
  reason?: string | null;
  detail?: string | null;
}

export interface AuditResponse {
  ok: boolean;
}

// ---- POST /api/processor/refunds (internal) ----
export interface ProcessorRefundRequest {
  amount: number;
}

export interface ProcessorRefundResponse {
  status: "succeeded" | "failed";
  id: string;
}

// ---- Identity/session JWT claims (HS256 handoff token) ----
export interface SessionClaims {
  sub: string;
  email: string;
  exp: number;
  iat?: number;
}

// ---- Header used for service-to-service auth ----
export const SERVICE_TOKEN_HEADER = "x-service-token";
