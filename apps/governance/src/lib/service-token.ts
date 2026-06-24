import { NextRequest, NextResponse } from "next/server";
import { SERVICE_TOKEN_HEADER } from "@refund-platform/contract";

// Guard for /api/* service-to-service calls from the refund app.
// Returns a 401 NextResponse if the shared token is missing/wrong, else null.
export function requireServiceToken(req: NextRequest): NextResponse | null {
  const provided = req.headers.get(SERVICE_TOKEN_HEADER);
  const expected = process.env.GOVERNANCE_SERVICE_TOKEN;
  if (!expected || provided !== expected) {
    return NextResponse.json(
      { error: "invalid service token" },
      { status: 401 }
    );
  }
  return null;
}
