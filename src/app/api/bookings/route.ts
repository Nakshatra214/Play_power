import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, assertNotSuspended, AuthError } from "@/lib/auth/server";
import { createClient } from "@/lib/supabase/server-client";
import {
  bookingIntentSchema,
  formatZodError,
  extractGuestCount,
} from "@/lib/validation/schemas";
import { bookingRateLimiter } from "@/lib/security/rate-limiter";
import {
  createBookingAtomic,
  getGuestBookings,
  BookingError,
} from "@/lib/data/bookings";

/**
 * POST /api/bookings
 * Concurrency-safe, server-authoritative reservation creation with idempotency.
 */
export async function POST(request: Request) {
  try {
    // 1. Enforce Server-Side Authenticated Identity
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        {
          error: {
            code: "UNAUTHORIZED",
            message: "Authentication required. Please sign in to make a reservation.",
          },
        },
        { status: 401 }
      );
    }

    await assertNotSuspended(user.id);

    // 2. Rate Limiting Check (10 booking requests per minute per user)
    const rateLimit = await bookingRateLimiter.check(user.id, 10, 60_000);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        {
          error: {
            code: "RATE_LIMITED",
            message: "Too many reservation requests. Please wait before trying again.",
            resetMs: rateLimit.resetMs,
          },
        },
        { status: 429 }
      );
    }

    // 3. Centralized Zod Validation
    let rawBody: unknown;
    try {
      rawBody = await request.json();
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

    const validated = bookingIntentSchema.parse(rawBody);
    const guestCount = extractGuestCount(validated.guests);

    // 4. Idempotency Key header
    const idempotencyKey =
      request.headers.get("idempotency-key") ||
      request.headers.get("Idempotency-Key") ||
      null;

    const supabase = await createClient();

    // 5. Atomic Booking Creation with DB Concurrency Exclusion
    const result = await createBookingAtomic({
      listingId: validated.listingId,
      guestId: user.id, // Strictly server-derived identity!
      checkIn: validated.checkIn,
      checkOut: validated.checkOut,
      guestsCount: guestCount,
      idempotencyKey,
      supabaseClient: supabase,
    });

    // 6. Optionally initialize Stripe PaymentIntent if Stripe is configured
    let clientSecret: string | null = null;
    let paymentIntentId: string | null = null;

    if (process.env.STRIPE_SECRET_KEY) {
      try {
        const { createPaymentIntentForBooking } = await import("@/lib/payments/service");
        const piResult = await createPaymentIntentForBooking(result.booking.id, user.id);
        clientSecret = piResult.clientSecret;
        paymentIntentId = piResult.paymentIntentId;
      } catch (piErr) {
        console.warn("Could not automatically initialize PaymentIntent during booking creation:", piErr);
      }
    }

    return NextResponse.json(
      {
        id: result.booking.id,
        listingId: result.booking.listingId,
        status: result.booking.status,
        paymentStatus: result.booking.paymentStatus || "pending",
        paymentExpiresAt: result.booking.paymentExpiresAt || null,
        clientSecret,
        paymentIntentId,
        checkIn: result.booking.checkIn,
        checkOut: result.booking.checkOut,
        totalGuests: result.booking.guestsCount,
        totalPrice: result.booking.totalPrice,
        currency: result.booking.currency,
        createdAt: result.booking.createdAt,
        isDuplicate: result.isDuplicate,
        quote: result.quote,
      },
      { status: result.isDuplicate ? 200 : 201 }
    );
  } catch (error: unknown) {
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

    if (error instanceof AuthError) {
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

    console.error("Unhandled error in booking creation handler:", error);
    return NextResponse.json(
      {
        error: {
          code: "INTERNAL_ERROR",
          message: "An unexpected error occurred while creating your reservation.",
        },
      },
      { status: 500 }
    );
  }
}

/**
 * GET /api/bookings
 * Retrieves all bookings belonging to the authenticated guest.
 */
export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        {
          error: {
            code: "UNAUTHORIZED",
            message: "Authentication required to view trips.",
          },
        },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const filterParam = searchParams.get("filter") || searchParams.get("status");

    let filter: "upcoming" | "past" | "cancelled" | "all" = "all";
    if (filterParam === "upcoming" || filterParam === "past" || filterParam === "cancelled") {
      filter = filterParam;
    }

    const supabase = await createClient();
    const bookings = await getGuestBookings(user.id, filter, supabase);

    return NextResponse.json({
      bookings,
      total: bookings.length,
    });
  } catch (error: unknown) {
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

    console.error("Error in GET /api/bookings:", error);
    return NextResponse.json(
      {
        error: {
          code: "INTERNAL_ERROR",
          message: "Failed to load reservations.",
        },
      },
      { status: 500 }
    );
  }
}
