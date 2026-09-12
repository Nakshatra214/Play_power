import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, assertNotSuspended, AuthError } from "@/lib/auth/server";
import { bookingRateLimiter } from "@/lib/security/rate-limiter";
import { confirmDemoBookingPayment } from "@/lib/payments/service";
import { BookingError } from "@/lib/data/bookings";

const demoConfirmSchema = z.object({
  bookingId: z.string().uuid("Invalid booking identifier format."),
});

/**
 * POST /api/payments/demo-confirm
 * Safely confirms a pending booking in sandbox/demo mode.
 * Strictly verifies authenticated guest ownership, active hold validity,
 * and commits authoritative database confirmation and notification records.
 */
export async function POST(request: Request) {
  try {
    if (process.env.NODE_ENV === "production" && process.env.ALLOW_DEMO_PAYMENTS !== "true") {
      return NextResponse.json(
        {
          error: {
            code: "FORBIDDEN",
            message: "Demo payments are disabled in production environment.",
          },
        },
        { status: 403 }
      );
    }

    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        {
          error: {
            code: "UNAUTHORIZED",
            message: "Authentication required to confirm booking.",
          },
        },
        { status: 401 }
      );
    }

    await assertNotSuspended(user.id);

    // Rate limiting
    const rateLimit = await bookingRateLimiter.check(`demo-pay:${user.id}`, 15, 60_000);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        {
          error: {
            code: "RATE_LIMITED",
            message: "Too many payment attempts. Please wait a moment.",
            resetMs: rateLimit.resetMs,
          },
        },
        { status: 429 }
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: { code: "BAD_REQUEST", message: "Invalid JSON body." } },
        { status: 400 }
      );
    }

    const { bookingId } = demoConfirmSchema.parse(body);

    const result = await confirmDemoBookingPayment(bookingId, user.id);

    return NextResponse.json({
      success: true,
      bookingId: result.bookingId,
      message: "Reservation confirmed successfully in demo mode!",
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
        { error: { code: error.code, message: error.message } },
        { status: error.statusCode }
      );
    }

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", message: error.issues[0]?.message || "Invalid payload." } },
        { status: 400 }
      );
    }

    console.error("Demo payment confirmation error:", error);
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR", message: "Failed to confirm reservation." } },
      { status: 500 }
    );
  }
}
