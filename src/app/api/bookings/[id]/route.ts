import { NextResponse } from "next/server";
import { getCurrentUser, AuthError } from "@/lib/auth/server";
import { createClient } from "@/lib/supabase/server-client";
import { getBookingDetail, BookingError } from "@/lib/data/bookings";
import { isValidUuid } from "@/lib/validation/sanitizer";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(request: Request, { params }: RouteParams) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        {
          error: {
            code: "UNAUTHORIZED",
            message: "Authentication required to view this reservation.",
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
    const supabase = await createClient();
    const booking = await getBookingDetail(bookingId, user.id, supabase);

    return NextResponse.json({ booking });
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

    console.error("Error retrieving booking detail:", error);
    return NextResponse.json(
      {
        error: {
          code: "INTERNAL_ERROR",
          message: "Failed to load reservation details.",
        },
      },
      { status: 500 }
    );
  }
}
