import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/server";
import { removeFromWishlist, WishlistError } from "@/lib/data/wishlist";
import { bookingRateLimiter } from "@/lib/security/rate-limiter";
import { isValidUuid } from "@/lib/validation/sanitizer";

/**
 * DELETE /api/wishlist/[id]
 * Removes a listing from the authenticated user's wishlist.
 */
export async function DELETE(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: "Authentication required." } },
      { status: 401 }
    );
  }

  const { id: listingId } = await props.params;
  if (!listingId || !isValidUuid(listingId)) {
    return NextResponse.json(
      { error: { code: "BAD_REQUEST", message: "Invalid listing ID format." } },
      { status: 400 }
    );
  }

  const rateLimit = await bookingRateLimiter.check(user.id, 30, 60_000);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: { code: "RATE_LIMITED", message: "Too many requests." } },
      { status: 429 }
    );
  }

  try {
    const result = await removeFromWishlist(user.id, listingId);
    return NextResponse.json(result);
  } catch (err: unknown) {
    if (err instanceof WishlistError) {
      return NextResponse.json(
        { error: { code: err.code, message: err.message } },
        { status: err.statusCode }
      );
    }
    console.error("Unexpected error in DELETE /api/wishlist/[id]:", err);
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR", message: "Failed to remove from wishlist." } },
      { status: 500 }
    );
  }
}
