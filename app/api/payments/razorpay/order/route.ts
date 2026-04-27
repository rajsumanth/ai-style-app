import { NextRequest, NextResponse } from "next/server";
import { trackServerEvent } from "@/lib/analytics";
import { createRazorpayOrder } from "@/lib/razorpay";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { resultId?: string };

    if (!body.resultId) {
      return NextResponse.json({ error: "Result id is required." }, { status: 400 });
    }

    trackServerEvent("checkout_started", {
      resultId: body.resultId,
      provider: "razorpay"
    });
    const order = await createRazorpayOrder(body.resultId);
    return NextResponse.json(order);
  } catch (caughtError) {
    const message = caughtError instanceof Error ? caughtError.message : "Unable to create Razorpay order.";
    trackServerEvent("payment_failed", {
      provider: "razorpay",
      stage: "order_create",
      error: message
    });
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
