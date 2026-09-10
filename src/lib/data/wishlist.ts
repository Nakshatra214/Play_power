import "server-only";
import { supabaseAdmin } from "@/lib/supabase/server";

export class WishlistError extends Error {
  code: string;
  statusCode: number;

  constructor(code: string, message: string, statusCode = 400) {
    super(message);
    this.name = "WishlistError";
    this.code = code;
    this.statusCode = statusCode;
  }
}

export interface WishlistListingItem {
  id: string;
  listingId: string;
  title: string;
  city: string;
  country: string;
  propertyType: string;
  pricePerNight: number;
  currency: string;
  heroPhotoUrl: string;
  rating: number;
  reviewCount: number;
  createdAt: string;
}

/**
 * Retrieves the authenticated user's wishlist of saved listings.
 * Only returns active/accessible published listings.
 */
export async function getUserWishlist(userId: string): Promise<WishlistListingItem[]> {
  const { data: items, error } = await supabaseAdmin
    .from("wishlist_items")
    .select(
      `
      id,
      listing_id,
      created_at,
      listings:listing_id (
        id,
        title,
        city,
        country,
        property_type,
        price_per_night,
        currency,
        status,
        deleted_at,
        photos:listing_photos (
          storage_path,
          is_hero,
          display_order
        )
      )
    `
    )
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error retrieving user wishlist:", error);
    throw new WishlistError("DATABASE_ERROR", "Failed to retrieve wishlist.", 500);
  }

  if (!items) return [];

  // Filter for published non-deleted listings
  const validItems: WishlistListingItem[] = [];

  for (const item of items) {
    const listing = Array.isArray(item.listings) ? item.listings[0] : item.listings;
    if (!listing || listing.status !== "published" || listing.deleted_at) {
      continue;
    }

    const photos = (listing.photos || []) as Array<{
      storage_path: string;
      is_hero: boolean;
      display_order: number;
    }>;
    const heroPhoto = photos.find((p) => p.is_hero) || photos[0];
    const heroPhotoUrl = heroPhoto ? heroPhoto.storage_path : "/images/placeholder-listing.jpg";

    // Query aggregated reviews
    const { data: revs } = await supabaseAdmin
      .from("reviews")
      .select("rating")
      .eq("listing_id", listing.id);

    const count = revs?.length || 0;
    const avg = count > 0 ? revs!.reduce((acc, r) => acc + Number(r.rating), 0) / count : 5.0;

    validItems.push({
      id: item.id,
      listingId: listing.id,
      title: listing.title,
      city: listing.city,
      country: listing.country,
      propertyType: listing.property_type,
      pricePerNight: Number(listing.price_per_night),
      currency: listing.currency,
      heroPhotoUrl,
      rating: Number(avg.toFixed(2)),
      reviewCount: count,
      createdAt: item.created_at,
    });
  }

  return validItems;
}

/**
 * Checks if a specific listing is in the user's wishlist.
 */
export async function isListingInWishlist(userId: string, listingId: string): Promise<boolean> {
  const { data, error } = await supabaseAdmin
    .from("wishlist_items")
    .select("id")
    .eq("user_id", userId)
    .eq("listing_id", listingId)
    .maybeSingle();

  if (error) {
    console.error("Error checking wishlist status:", error);
    return false;
  }

  return Boolean(data);
}

/**
 * Adds a published listing to the user's wishlist.
 * Idempotent: duplicate addition produces no error.
 */
export async function addToWishlist(
  userId: string,
  listingId: string
): Promise<{ success: boolean; isFavorited: boolean }> {
  // 1. Verify listing exists and is published
  const { data: listing, error: listError } = await supabaseAdmin
    .from("listings")
    .select("id, status, deleted_at")
    .eq("id", listingId)
    .maybeSingle();

  if (listError || !listing) {
    throw new WishlistError("LISTING_NOT_FOUND", "The listing does not exist.", 404);
  }

  if (listing.status !== "published" || listing.deleted_at) {
    throw new WishlistError(
      "LISTING_NOT_AVAILABLE",
      "Only published listings can be added to your wishlist.",
      400
    );
  }

  // 2. Insert into wishlist_items (idempotent upsert)
  const { error: insertError } = await supabaseAdmin
    .from("wishlist_items")
    .upsert(
      {
        user_id: userId,
        listing_id: listingId,
      },
      { onConflict: "user_id,listing_id" }
    );

  if (insertError) {
    console.error("Error inserting into wishlist_items:", insertError);
    throw new WishlistError("DATABASE_ERROR", "Failed to add listing to wishlist.", 500);
  }

  // 3. Mirror into favorites table for backward compatibility
  await supabaseAdmin
    .from("favorites")
    .upsert(
      {
        user_id: userId,
        listing_id: listingId,
      },
      { onConflict: "user_id,listing_id" }
    );

  return { success: true, isFavorited: true };
}

/**
 * Removes a listing from the user's wishlist.
 */
export async function removeFromWishlist(
  userId: string,
  listingId: string
): Promise<{ success: boolean; isFavorited: boolean }> {
  const { error: delError } = await supabaseAdmin
    .from("wishlist_items")
    .delete()
    .eq("user_id", userId)
    .eq("listing_id", listingId);

  if (delError) {
    console.error("Error removing from wishlist_items:", delError);
    throw new WishlistError("DATABASE_ERROR", "Failed to remove listing from wishlist.", 500);
  }

  // Mirror delete from favorites
  await supabaseAdmin
    .from("favorites")
    .delete()
    .eq("user_id", userId)
    .eq("listing_id", listingId);

  return { success: true, isFavorited: false };
}
