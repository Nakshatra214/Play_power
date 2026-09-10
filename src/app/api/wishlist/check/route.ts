import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/server";
import { isListingInWishlist } from "@/lib/data/wishlist";

/**
 * GET /api/wishlist/check?listingId=...
 * Checks whether a listing is in the user's wishlist.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const listingId = searchParams.get("listingId");

  if (!listingId) {
    return NextResponse.json({ isFavorited: false });
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ isFavorited: false, isAuthenticated: false });
  }

  const isFavorited = await isListingInWishlist(user.id, listingId);
  return NextResponse.json({ isFavorited, isAuthenticated: true });
}
