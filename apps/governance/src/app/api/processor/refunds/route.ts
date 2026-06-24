import { NextRequest, NextResponse } from "next/server";
import type { ProcessorRefundResponse } from "@refund-platform/contract";

export const dynamic = "force-dynamic";

// Mock payment processor. Lives ONLY in governance and is guarded by the
// processor key (which the refund app never holds). Self-contained — no real
// Stripe call.
export async function POST(req: NextRequest) {
  const provided = req.headers.get("x-processor-key");
  if (!provided || provided !== process.env.PROCESSOR_API_KEY) {
    return NextResponse.json({ error: "invalid processor key" }, { status: 401 });
  }

  const body = (await req.json()) as { amount?: number };
  if (typeof body.amount !== "number") {
    return NextResponse.json({ error: "missing amount" }, { status: 400 });
  }

  const result: ProcessorRefundResponse = {
    status: "succeeded",
    id: `proc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
  };
  return NextResponse.json(result);
}
