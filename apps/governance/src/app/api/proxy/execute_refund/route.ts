import { NextRequest, NextResponse } from "next/server";
import { requireServiceToken } from "@/lib/service-token";
import type {
  ExecuteRefundRequest,
  ExecuteRefundResponse,
  ProcessorRefundResponse,
} from "@refund-platform/contract";

export const dynamic = "force-dynamic";

// Secrets proxy: the refund app calls this with the service token; governance
// attaches the held processor key and calls the mock processor. The processor
// key never leaves governance.
export async function POST(req: NextRequest) {
  const denied = requireServiceToken(req);
  if (denied) return denied;

  const body = (await req.json()) as Partial<ExecuteRefundRequest>;
  if (!body.refundId || typeof body.amount !== "number") {
    return NextResponse.json({ error: "missing fields" }, { status: 400 });
  }

  const appBaseUrl = process.env.APP_BASE_URL ?? "http://localhost:3001";
  const res = await fetch(`${appBaseUrl}/api/processor/refunds`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-processor-key": process.env.PROCESSOR_API_KEY ?? "",
    },
    body: JSON.stringify({ amount: body.amount }),
    cache: "no-store",
  });

  if (!res.ok) {
    return NextResponse.json(
      { status: "failed", processorId: "" } satisfies ExecuteRefundResponse,
      { status: 502 }
    );
  }

  const processor = (await res.json()) as ProcessorRefundResponse;
  const result: ExecuteRefundResponse = {
    status: processor.status,
    processorId: processor.id,
  };
  return NextResponse.json(result);
}
