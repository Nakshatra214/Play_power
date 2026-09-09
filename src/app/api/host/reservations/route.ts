import { NextResponse } from "next/server";
import { requireHost, AuthError } from "@/lib/auth/server";
import { getHostReservations, BookingError } from "@/lib/data/bookings";
import { hostRateLimiter } from "@/lib/security/rate-limiter";

export async function GET(request: Request) {
  try {
    const user = await requireHost();

    // Rate limiting
    const rateLimit = await hostRateLimiter.check(`host-res:${user.id}`, 30, 60_000);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        {
          error: {
            code: "RATE_LIMITED",
            message: "Too many reservation requests. Please wait a moment.",
            resetMs: rateLimit.resetMs,
          },
        },
        { status: 429 }
      );
    }

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status") || undefined;

    const reservations = await getHostReservations(user.id, status);

    return NextResponse.json({
      reservations,
      total: reservations.length,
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

    console.error("Error in host reservations route:", error);
    return NextResponse.json(
      {
        error: {
          code: "INTERNAL_ERROR",
          message: "Failed to load host reservations.",
        },
      },
      { status: 500 }
    );
  }
}
