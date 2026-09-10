import { NextResponse } from "next/server";
import { processStripeWebhookEvent } from "@/lib/payments/service";

/**
 * POST /api/webhooks/stripe
 * Stripe webhook handler with cryptographic signature verification and event deduplication.
 *
 * Master Engineering Rules:
 * - Read raw text body.
 * - Cryptographically verify signature using STRIPE_WEBHOOK_SECRET.
 * - Idempotently record events in stripe_webhook_events.
 * - Return 200 on successful or duplicate processing.
 * - Return 400 on signature failure.
 * - Return 500 on retryable processing failure.
 */
export async function POST(request: Request) {
  let rawBody: string;
  try {
    rawBody = await request.text();
  } catch (err: unknown) {
    console.error("Failed to read raw webhook body:", err);
    return NextResponse.json(
      { error: "Could not read raw request body." },
      { status: 400 }
    );
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json(
      { error: "Missing stripe-signature header." },
      { status: 400 }
    );
  }

  try {
    const result = await processStripeWebhookEvent(rawBody, signature);
    return NextResponse.json({
      received: true,
      isDuplicate: result.isDuplicate || false,
      eventType: result.eventType,
    });
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : "Webhook processing error.";
    console.error("Stripe webhook processing error:", errorMessage);

    const lowerMsg = errorMessage.toLowerCase();
    if (lowerMsg.includes("signature") || lowerMsg.includes("verification failed")) {
      return NextResponse.json(
        { error: errorMessage },
        { status: 400 }
      );
    }

    // Return 500 for internal/database failures so Stripe knows to retry delivery
    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    );
  }
}
