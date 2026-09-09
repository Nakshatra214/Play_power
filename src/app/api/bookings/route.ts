import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, AuthError } from "@/lib/auth/server";
import { bookingIntentSchema, formatZodError } from "@/lib/validation/schemas";
import { bookingRateLimiter } from "@/lib/security/rate-limiter";
import { supabaseAdmin } from "@/lib/supabase/server";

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

    // 2. Rate Limiting Check (10 booking intents per minute per user)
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

    // 4. Server-Authoritative Listing Verification & Price Calculation
    const { data: listing, error: listingError } = await supabaseAdmin
      .from("listings")
      .select("id, price_per_night, guests, status")
      .eq("id", validated.listingId)
      .single();

    if (listingError || !listing || listing.status !== "published") {
      return NextResponse.json(
        {
          error: {
            code: "LISTING_NOT_FOUND",
            message: "The requested listing is unavailable or does not exist.",
          },
        },
        { status: 404 }
      );
    }

    const totalGuests = validated.guests.adults + validated.guests.children;
    if (totalGuests > listing.guests) {
      return NextResponse.json(
        {
          error: {
            code: "GUEST_LIMIT_EXCEEDED",
            message: `This listing accommodates a maximum of ${listing.guests} guests.`,
          },
        },
        { status: 422 }
      );
    }

    // Calculate nights & server-authoritative price
    const checkInDate = new Date(validated.checkIn);
    const checkOutDate = new Date(validated.checkOut);
    const nights = Math.max(
      1,
      Math.round((checkOutDate.getTime() - checkInDate.getTime()) / (1000 * 60 * 60 * 24))
    );

    const pricePerNight = Number(listing.price_per_night);
    const cleaningFee = 250;
    const serviceFee = 95;
    const authoritativeTotal = pricePerNight * nights + cleaningFee + serviceFee;

    // 5. Ensure Profile Exists for Authenticated User
    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("id")
      .eq("id", user.id)
      .single();

    if (!profile) {
      // Synchronize minimal profile if trigger had not yet executed
      const fallbackName = user.user_metadata?.full_name || user.email?.split("@")[0] || "Guest";
      await supabaseAdmin.from("profiles").insert({
        id: user.id,
        full_name: fallbackName,
        role: "guest",
      });
    }

    // 6. Concurrency-Safe Database Insertion
    const { data: dbBooking, error: dbError } = await supabaseAdmin
      .from("bookings")
      .insert({
        listing_id: validated.listingId,
        guest_id: user.id, // Strictly server-derived identity!
        check_in: validated.checkIn,
        check_out: validated.checkOut,
        guests_count: totalGuests,
        total_price: authoritativeTotal,
        currency: "USD",
        status: "pending",
      })
      .select()
      .single();

    if (dbError) {
      // Check for PostgreSQL exclusion constraint error (btree_gist date overlap)
      if (dbError.code === "23P01" || dbError.message.includes("no_overlapping_confirmed_bookings")) {
        return NextResponse.json(
          {
            error: {
              code: "BOOKING_CONFLICT",
              message: "The requested dates are no longer available for this property.",
            },
          },
          { status: 409 }
        );
      }

      console.error("Database error creating booking:", dbError.message);
      return NextResponse.json(
        {
          error: {
            code: "DATABASE_ERROR",
            message: "Unable to create reservation at this time. Please try again later.",
          },
        },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        id: dbBooking.id,
        listingId: dbBooking.listing_id,
        status: dbBooking.status,
        checkIn: dbBooking.check_in,
        checkOut: dbBooking.check_out,
        totalGuests: dbBooking.guests_count,
        totalPrice: Number(dbBooking.total_price),
        createdAt: dbBooking.created_at,
      },
      { status: 201 }
    );
  } catch (error: unknown) {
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

    console.error("Unhandled error in booking handler:", error);
    return NextResponse.json(
      {
        error: {
          code: "INTERNAL_ERROR",
          message: "An unexpected error occurred. Please try again.",
        },
      },
      { status: 500 }
    );
  }
}
