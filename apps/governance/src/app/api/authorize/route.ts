import { NextRequest, NextResponse } from "next/server";
import { requireServiceToken } from "@/lib/service-token";
import { decide } from "@/lib/authorize";
import type { AuthorizeRequest } from "@refund-platform/contract";

export const dynamic = "force-dynamic";

// Policy decision point. Pure decision — no side effects. The refund app calls
// this on page load and before every protected action.
export async function POST(req: NextRequest) {
  const denied = requireServiceToken(req);
  if (denied) return denied;

  const body = (await req.json()) as Partial<AuthorizeRequest>;
  if (!body.actorEmail || !body.action) {
    return NextResponse.json({ error: "missing fields" }, { status: 400 });
  }

  const result = await decide(
    body.actorEmail,
    body.action,
    Number(body.amount ?? 0)
  );
  return NextResponse.json(result);
}
