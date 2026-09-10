import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/server";
import { getUserWishlist, addToWishlist, WishlistError } from "@/lib/data/wishlist";
import { wishlistMutationSchema, formatZodError } from "@/lib/validation/schemas";
import { bookingRateLimiter } from "@/lib/security/rate-limiter";
import { z } from "zod";

/**
 * GET /api/wishlist
 * Returns saved listings for the authenticated user.
 */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: "Authentication required to view wishlist." } },
      { status: 401 }
    );
  }

  try {
    const items = await getUserWishlist(user.id);
    return NextResponse.json({ wishlist: items });
  } catch (err: unknown) {
    if (err instanceof WishlistError) {
      return NextResponse.json(
        { error: { code: err.code, message: err.message } },
        { status: err.statusCode }
      );
    }
    console.error("Unexpected error in GET /api/wishlist:", err);
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR", message: "Failed to load wishlist." } },
      { status: 500 }
    );
  }
}

/**
 * POST /api/wishlist
 * Adds a listing to the authenticated user's wishlist.
 */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: "Authentication required to save listings." } },
      { status: 401 }
    );
  }

  const rateLimit = await bookingRateLimiter.check(user.id, 30, 60_000);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: { code: "RATE_LIMITED", message: "Too many requests. Please slow down." } },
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
    const { listingId } = wishlistMutationSchema.parse(body);
    const result = await addToWishlist(user.id, listingId);
    return NextResponse.json(result);
  } catch (err: unknown) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: formatZodError(err) }, { status: 422 });
    }
    if (err instanceof WishlistError) {
      return NextResponse.json(
        { error: { code: err.code, message: err.message } },
        { status: err.statusCode }
      );
    }
    console.error("Unexpected error in POST /api/wishlist:", err);
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR", message: "Failed to update wishlist." } },
      { status: 500 }
    );
  }
}
