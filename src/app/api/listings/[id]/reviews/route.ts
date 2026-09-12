import { NextResponse } from "next/server";
import { getCurrentUser, assertNotSuspended, AuthError } from "@/lib/auth/server";
import {
  getListingReviews,
  createVerifiedReview,
  ReviewError,
} from "@/lib/data/reviews";
import { createReviewSchema, formatZodError } from "@/lib/validation/schemas";
import { reviewRateLimiter } from "@/lib/security/rate-limiter";
import { isValidUuid } from "@/lib/validation/sanitizer";
import { z } from "zod";

/**
 * GET /api/listings/[id]/reviews
 * Returns reviews and computed aggregate rating statistics for a listing.
 */
export async function GET(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  const { id: listingId } = await props.params;

  if (!listingId || !isValidUuid(listingId)) {
    return NextResponse.json(
      { error: { code: "BAD_REQUEST", message: "Invalid listing ID format." } },
      { status: 400 }
    );
  }

  try {
    const summary = await getListingReviews(listingId);
    return NextResponse.json({ ...summary, totalCount: summary.totalReviews });
  } catch (err: unknown) {
    if (err instanceof ReviewError) {
      return NextResponse.json(
        { error: { code: err.code, message: err.message } },
        { status: err.statusCode }
      );
    }
    console.error("Error in GET /api/listings/[id]/reviews:", err);
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR", message: "Failed to load reviews." } },
      { status: 500 }
    );
  }
}

/**
 * POST /api/listings/[id]/reviews
 * Submits a verified stay review. Requires authenticated guest with completed booking.
 */
export async function POST(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: "Authentication required to submit reviews." } },
      { status: 401 }
    );
  }

  try {
    await assertNotSuspended(user.id);
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json(
        { error: { code: err.code, message: err.message } },
        { status: err.statusCode }
      );
    }
  }

  const { id: listingId } = await props.params;
  if (!listingId || !isValidUuid(listingId)) {
    return NextResponse.json(
      { error: { code: "BAD_REQUEST", message: "Invalid listing ID format." } },
      { status: 400 }
    );
  }

  const rateLimit = await reviewRateLimiter.check(user.id, 10, 60_000);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: { code: "RATE_LIMITED", message: "Too many review attempts. Please slow down." } },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: { code: "BAD_REQUEST", message: "Invalid JSON in request body." } },
      { status: 400 }
    );
  }

  try {
    const input = createReviewSchema.parse(body);
    const review = await createVerifiedReview(user.id, listingId, input);
    return NextResponse.json({ review }, { status: 201 });
  } catch (err: unknown) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: formatZodError(err) }, { status: 422 });
    }
    if (err instanceof ReviewError) {
      return NextResponse.json(
        { error: { code: err.code, message: err.message } },
        { status: err.statusCode }
      );
    }
    console.error("Error in POST /api/listings/[id]/reviews:", err);
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR", message: "Failed to submit review." } },
      { status: 500 }
    );
  }
}
