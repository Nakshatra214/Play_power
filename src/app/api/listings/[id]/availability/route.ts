import { NextResponse } from "next/server";
import { getListingUnavailableDates, BookingError } from "@/lib/data/bookings";
import { supabaseAdmin } from "@/lib/supabase/server";
import { bookingRateLimiter } from "@/lib/security/rate-limiter";
import { isValidUuid } from "@/lib/validation/sanitizer";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(request: Request, { params }: RouteParams) {
  try {
    const { id: listingId } = await params;

    if (!listingId || !isValidUuid(listingId)) {
      return NextResponse.json(
        {
          error: {
            code: "BAD_REQUEST",
            message: "Invalid listing ID format.",
          },
        },
        { status: 400 }
      );
    }

    // 1. Rate limiting
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip") ||
      "anonymous-availability";

    const rateLimit = await bookingRateLimiter.check(`avail:${ip}`, 60, 60_000);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        {
          error: {
            code: "RATE_LIMITED",
            message: "Too many calendar requests. Please wait a moment.",
            resetMs: rateLimit.resetMs,
          },
        },
        { status: 429 }
      );
    }

    // 2. Verify listing exists
    const { data: listing, error } = await supabaseAdmin
      .from("listings")
      .select("id, status, deleted_at")
      .eq("id", listingId)
      .single();

    if (error || !listing || listing.deleted_at || listing.status !== "published") {
      return NextResponse.json(
        {
          error: {
            code: "LISTING_NOT_FOUND",
            message: "Listing not found or not published.",
          },
        },
        { status: 404 }
      );
    }

    // 3. Retrieve unavailable dates (booked intervals)
    const unavailableRanges = await getListingUnavailableDates(listingId);

    return NextResponse.json({
      listingId,
      unavailableRanges,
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

    console.error("Error in availability route:", error);
    return NextResponse.json(
      {
        error: {
          code: "INTERNAL_ERROR",
          message: "Failed to retrieve calendar availability.",
        },
      },
      { status: 500 }
    );
  }
}
