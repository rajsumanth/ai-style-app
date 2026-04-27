import "server-only";

import { createHmac, timingSafeEqual } from "crypto";
import { STYLE_REPORT_PRICE } from "@/lib/paywall";

type UnlockTokenPayload = {
  resultId: string;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  verifiedAt: string;
};

type RazorpayOrderEntity = {
  id: string;
  amount: number;
  currency: string;
};

function getRazorpayConfig() {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!keyId || !keySecret) {
    throw new Error("Razorpay is not configured.");
  }

  return { keyId, keySecret };
}

function getUnlockSecret() {
  const secret = process.env.APP_UNLOCK_SECRET || process.env.RAZORPAY_KEY_SECRET;

  if (!secret) {
    throw new Error("Unlock token secret is not configured.");
  }

  return secret;
}

function base64UrlEncode(value: string) {
  return Buffer.from(value, "utf8").toString("base64url");
}

function base64UrlDecode(value: string) {
  return Buffer.from(value, "base64url").toString("utf8");
}

function signPayload(encodedPayload: string) {
  return createHmac("sha256", getUnlockSecret()).update(encodedPayload).digest("base64url");
}

export async function createRazorpayOrder(resultId: string) {
  const { keyId, keySecret } = getRazorpayConfig();
  const response = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      amount: STYLE_REPORT_PRICE.inr,
      currency: "INR",
      receipt: `style-${resultId}`.slice(0, 40),
      notes: {
        resultId,
        product: "AI Style Analysis Report"
      }
    }),
    cache: "no-store"
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Unable to create Razorpay order. ${body}`);
  }

  const order = (await response.json()) as RazorpayOrderEntity;
  return {
    orderId: order.id,
    keyId,
    amount: order.amount,
    currency: order.currency,
    productLabel: "Full AI Style Report"
  };
}

export function verifyRazorpayPaymentSignature(input: {
  orderId: string;
  paymentId: string;
  signature: string;
}) {
  const { keySecret } = getRazorpayConfig();
  const expected = createHmac("sha256", keySecret)
    .update(`${input.orderId}|${input.paymentId}`)
    .digest("hex");

  return timingSafeEqual(Buffer.from(expected), Buffer.from(input.signature));
}

export function createUnlockToken(payload: UnlockTokenPayload) {
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const signature = signPayload(encodedPayload);
  return `${encodedPayload}.${signature}`;
}

export function verifyUnlockToken(token: string, expectedResultId: string) {
  try {
    const [encodedPayload, providedSignature] = token.split(".");
    if (!encodedPayload || !providedSignature) {
      return false;
    }

    const expectedSignature = signPayload(encodedPayload);
    const expectedBuffer = Buffer.from(expectedSignature);
    const providedBuffer = Buffer.from(providedSignature);

    if (expectedBuffer.length !== providedBuffer.length) {
      return false;
    }

    if (!timingSafeEqual(expectedBuffer, providedBuffer)) {
      return false;
    }

    const payload = JSON.parse(base64UrlDecode(encodedPayload)) as UnlockTokenPayload;
    return payload.resultId === expectedResultId;
  } catch {
    return false;
  }
}
