import { NextResponse } from "next/server";
import { getCurrentUser, AuthError } from "@/lib/auth/server";
import { cancelBooking, BookingError } from "@/lib/data/bookings";
import { bookingRateLimiter } from "@/lib/security/rate-limiter";
import { isValidUuid } from "@/lib/validation/sanitizer";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function POST(request: Request, { params }: RouteParams) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        {
          error: {
            code: "UNAUTHORIZED",
            message: "Authentication required to cancel a reservation.",
          },
        },
        { status: 401 }
      );
    }

    const { id: bookingId } = await params;
    if (!bookingId || !isValidUuid(bookingId)) {
      return NextResponse.json(
        {
          error: {
            code: "BAD_REQUEST",
            message: "Invalid booking ID format.",
          },
        },
        { status: 400 }
      );
    }

    // Rate limiting (10 cancel actions per minute)
    const rateLimit = await bookingRateLimiter.check(`cancel:${user.id}`, 10, 60_000);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        {
          error: {
            code: "RATE_LIMITED",
            message: "Too many cancellation requests. Please wait a moment.",
            resetMs: rateLimit.resetMs,
          },
        },
        { status: 429 }
      );
    }

    const cancelledBooking = await cancelBooking(bookingId, user.id);

    return NextResponse.json({
      booking: cancelledBooking,
      message: "Reservation successfully cancelled.",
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

    console.error("Error in cancel booking route:", error);
    return NextResponse.json(
      {
        error: {
          code: "INTERNAL_ERROR",
          message: "Failed to cancel reservation.",
        },
      },
      { status: 500 }
    );
  }
}
