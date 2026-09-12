import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/server";
import { getBookingPaymentStatus } from "@/lib/payments/service";
import { BookingError } from "@/lib/data/bookings";
import { isValidUuid } from "@/lib/validation/sanitizer";

/**
 * GET /api/payments/[id]
 * Retrieves authoritative payment and booking status for a given booking.
 * Restricted to the authenticated booking owner.
 */
export async function GET(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        {
          error: {
            code: "UNAUTHORIZED",
            message: "Authentication required.",
          },
        },
        { status: 401 }
      );
    }

    const { id: bookingId } = await props.params;
    if (!bookingId || !isValidUuid(bookingId)) {
      return NextResponse.json(
        {
          error: {
            code: "BAD_REQUEST",
            message: "Invalid booking identifier format.",
          },
        },
        { status: 400 }
      );
    }

    const statusSummary = await getBookingPaymentStatus(bookingId, user.id);

    return NextResponse.json(statusSummary);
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

    return NextResponse.json(
      {
        error: {
          code: "INTERNAL_ERROR",
          message: error instanceof Error ? error.message : "Failed to retrieve payment status.",
        },
      },
      { status: 500 }
    );
  }
}
