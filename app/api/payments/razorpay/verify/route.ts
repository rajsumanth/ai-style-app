import { NextRequest, NextResponse } from "next/server";
import { trackServerEvent } from "@/lib/analytics";
import { createUnlockToken, verifyRazorpayPaymentSignature } from "@/lib/razorpay";
import { RazorpayVerifyResponse } from "@/lib/types";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      resultId?: string;
      razorpay_order_id?: string;
      razorpay_payment_id?: string;
      razorpay_signature?: string;
    };

    if (!body.resultId || !body.razorpay_order_id || !body.razorpay_payment_id || !body.razorpay_signature) {
      return NextResponse.json({ error: "Payment verification payload is incomplete." }, { status: 400 });
    }

    const valid = verifyRazorpayPaymentSignature({
      orderId: body.razorpay_order_id,
      paymentId: body.razorpay_payment_id,
      signature: body.razorpay_signature
    });

    if (!valid) {
      trackServerEvent("payment_failed", {
        provider: "razorpay",
        stage: "signature_check",
        resultId: body.resultId
      });
      return NextResponse.json({ error: "Payment signature verification failed." }, { status: 400 });
    }

    const verifiedAt = new Date().toISOString();
    const unlockToken = createUnlockToken({
      resultId: body.resultId,
      razorpayOrderId: body.razorpay_order_id,
      razorpayPaymentId: body.razorpay_payment_id,
      verifiedAt
    });

    const payload: RazorpayVerifyResponse = {
      unlocked: true,
      unlockToken,
      verifiedAt,
      razorpayOrderId: body.razorpay_order_id,
      razorpayPaymentId: body.razorpay_payment_id
    };

    trackServerEvent("payment_success", {
      provider: "razorpay",
      resultId: body.resultId,
      orderId: body.razorpay_order_id,
      paymentId: body.razorpay_payment_id
    });

    return NextResponse.json(payload);
  } catch (caughtError) {
    const message = caughtError instanceof Error ? caughtError.message : "Payment verification failed.";
    trackServerEvent("payment_failed", {
      provider: "razorpay",
      stage: "verify_route",
      error: message
    });
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
