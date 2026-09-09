import { NextResponse } from "next/server";
import { z } from "zod";
import { bookingIntentSchema, formatZodError, extractGuestCount } from "@/lib/validation/schemas";
import { bookingRateLimiter } from "@/lib/security/rate-limiter";
import { supabaseAdmin } from "@/lib/supabase/server";
import { calculateBookingQuote, validateDateRange } from "@/lib/booking/pricing";
import { checkListingAvailability } from "@/lib/data/bookings";

export async function POST(request: Request) {
  try {
    // 1. Rate Limiting (IP or User)
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip") ||
      "anonymous-quote";

    const rateLimit = await bookingRateLimiter.check(`quote:${ip}`, 30, 60_000);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        {
          error: {
            code: "RATE_LIMITED",
            message: "Too many quote requests. Please wait a moment.",
            resetMs: rateLimit.resetMs,
          },
        },
        { status: 429 }
      );
    }

    // 2. Parse and Validate Request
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

    // 3. Validate Stay Dates
    const dateValidation = validateDateRange(validated.checkIn, validated.checkOut);
    if (!dateValidation.valid) {
      return NextResponse.json(
        {
          error: {
            code: "INVALID_DATES",
            message: dateValidation.error || "Invalid reservation dates.",
          },
        },
        { status: 422 }
      );
    }

    // 4. Retrieve Listing from DB
    const { data: listing, error: listingError } = await supabaseAdmin
      .from("listings")
      .select("id, status, price_per_night, guests, currency, deleted_at")
      .eq("id", validated.listingId)
      .single();

    if (listingError || !listing || listing.deleted_at) {
      return NextResponse.json(
        {
          error: {
            code: "LISTING_NOT_FOUND",
            message: "Listing not found or unavailable.",
          },
        },
        { status: 404 }
      );
    }

    if (listing.status !== "published") {
      return NextResponse.json(
        {
          error: {
            code: "LISTING_NOT_BOOKABLE",
            message: "Only published listings can be quoted or reserved.",
          },
        },
        { status: 409 }
      );
    }

    if (guestCount > listing.guests) {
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

    // 5. Authoritative Price Calculation
    const quote = calculateBookingQuote({
      pricePerNight: Number(listing.price_per_night),
      checkIn: validated.checkIn,
      checkOut: validated.checkOut,
      currency: listing.currency,
    });

    // 6. Check Availability
    const isAvailable = await checkListingAvailability(
      validated.listingId,
      validated.checkIn,
      validated.checkOut
    );

    return NextResponse.json({
      available: isAvailable,
      quote: {
        nights: quote.nights,
        pricePerNight: quote.pricePerNight,
        subtotal: quote.subtotal,
        cleaningFee: quote.cleaningFee,
        serviceFee: quote.serviceFee,
        total: quote.total,
        currency: quote.currency,
      },
    });
  } catch (error: unknown) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          error: formatZodError(error),
        },
        { status: 422 }
      );
    }

    console.error("Error in quote handler:", error);
    return NextResponse.json(
      {
        error: {
          code: "INTERNAL_ERROR",
          message: "An unexpected error occurred while calculating the quote.",
        },
      },
      { status: 500 }
    );
  }
}
