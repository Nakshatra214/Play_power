import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, assertNotSuspended, AuthError } from "@/lib/auth/server";
import { bookingRateLimiter } from "@/lib/security/rate-limiter";
import { createPaymentIntentForBooking } from "@/lib/payments/service";
import { BookingError } from "@/lib/data/bookings";
import { formatZodError } from "@/lib/validation/schemas";

const createIntentSchema = z.object({
  bookingId: z.string().uuid("Invalid booking identifier format."),
});

/**
 * POST /api/payments/create-intent
 * Creates or retrieves a Stripe PaymentIntent for a pending booking.
 * Strictly verifies guest identity, booking ownership, and authoritative quote.
 */
export async function POST(request: Request) {
  try {
    // 1. Authenticated User Identity
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        {
          error: {
            code: "UNAUTHORIZED",
            message: "Authentication required to initiate payment.",
          },
        },
        { status: 401 }
      );
    }

    await assertNotSuspended(user.id);

    // 2. Rate Limiting
    const rateLimit = await bookingRateLimiter.check(user.id, 15, 60_000);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        {
          error: {
            code: "RATE_LIMITED",
            message: "Too many payment requests. Please wait before trying again.",
            resetMs: rateLimit.resetMs,
          },
        },
        { status: 429 }
      );
    }

    // 3. Body Validation
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        {
          error: {
            code: "BAD_REQUEST",
            message: "Invalid JSON in request body.",
          },
        },
        { status: 400 }
      );
    }

    const { bookingId } = createIntentSchema.parse(body);

    // 4. Create or Retrieve Stripe PaymentIntent
    const result = await createPaymentIntentForBooking(bookingId, user.id);

    return NextResponse.json({
      clientSecret: result.clientSecret,
      paymentIntentId: result.paymentIntentId,
      amount: result.amount,
      currency: result.currency,
      expiresAt: result.expiresAt,
    });
  } catch (error: unknown) {
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: { code: error.code, message: error.message } },
        { status: error.statusCode }
      );
    }

    if (error instanceof BookingError) {
      return NextResponse.json(
        {
          error: {
            code: error.code,
            message: error.message,
          },
        },
        { status: error.statusCode }
      );
    }

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          error: formatZodError(error),
        },
        { status: 422 }
      );
    }

    console.error("Unexpected error in /api/payments/create-intent:", error);
    return NextResponse.json(
      {
        error: {
          code: "INTERNAL_ERROR",
          message: error instanceof Error ? error.message : "Failed to initiate payment.",
        },
      },
      { status: 500 }
    );
  }
}
