import { Listing } from "../types";
import { supabase, isSupabaseConfigured } from "../supabase/client";
import { getCached, setCached } from "../redis";

export async function getListingById(
  id: string,
  options?: { allowDrafts?: boolean }
): Promise<Listing> {
  if (!isSupabaseConfigured) {
    throw new Error("Supabase is not configured. Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY.");
  }

  const cacheKey = `cache:listing:${id}`;
  if (!options?.allowDrafts) {
    const cached = await getCached<Listing>(cacheKey);
    if (cached) {
      return cached;
    }
  }

  try {
    let query = supabase
      .from("listings")
      .select(`
        *,
        profiles!host_id (*),
        listing_photos (*),
        listing_amenities (
          amenities (*)
        ),
        reviews (
          *,
          profiles!author_id (*)
        )
      `)
      .eq("id", id)
      .is("deleted_at", null);

    if (!options?.allowDrafts) {
      query = query.eq("status", "published");
    }

    const { data: listingData, error: listingError } = await query.single();

    if (listingError || !listingData) {
      throw new Error(`Failed to load listing [${id}] from database: ${listingError?.message || "Listing not found"}`);
    }

interface DbPhoto {
  id: string;
  storage_path: string;
  room_label?: string | null;
  caption?: string | null;
  display_order: number;
  is_hero: boolean;
}

interface DbAmenity {
  id: string;
  key: string;
  label: string;
  category?: string | null;
  icon_key?: string | null;
}

interface DbListingAmenity {
  amenities: DbAmenity | null;
}

interface DbReview {
  id: string;
  rating: number;
  created_at: string;
  comment?: string | null;
  profiles?: {
    id?: string;
    full_name?: string | null;
    avatar_url?: string | null;
    bio?: string | null;
    is_superhost?: boolean | null;
  } | null;
}

    // Map Supabase relational response to domain model
    const rawPhotos = (listingData.listing_photos || []) as DbPhoto[];
    const photos = rawPhotos
      .sort((a, b) => a.display_order - b.display_order)
      .map((p) => {
        let storagePath = p.storage_path;
        if (storagePath && storagePath.includes("photo-1540518614846-7ede433c4550")) {
          storagePath = "https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=1000&q=80";
        }
        return {
          id: p.id,
          storagePath,
          roomLabel: p.room_label || "Other",
          caption: p.caption || "",
          displayOrder: p.display_order,
          isHero: p.is_hero,
        };
      });

    const rawListingAmenities = (listingData.listing_amenities || []) as DbListingAmenity[];
    const amenities = rawListingAmenities
      .map((la) => la.amenities)
      .filter((a): a is DbAmenity => Boolean(a))
      .map((a) => ({
        id: a.id,
        key: a.key,
        label: a.label,
        category: a.category || "General",
        iconKey: a.icon_key || "check",
      }));

    const rawReviews = (listingData.reviews || []) as DbReview[];
    const reviews = rawReviews.map((r) => ({
      id: r.id,
      authorName: r.profiles?.full_name || "Guest",
      authorAvatarUrl: r.profiles?.avatar_url || "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&q=80",
      authorLocation: "Verified Guest",
      rating: r.rating,
      date: new Date(r.created_at).toLocaleDateString("en-US", { month: "long", year: "numeric" }),
      comment: r.comment || "",
    }));

    const avgRating = reviews.length > 0
      ? Number((reviews.reduce((acc, r) => acc + r.rating, 0) / reviews.length).toFixed(2))
      : 5.0;

    const result: Listing = {
      id: listingData.id,
      title: listingData.title,
      subtitle: listingData.subtitle || `${listingData.property_type} in ${listingData.city}, ${listingData.state || listingData.country}`,
      description: listingData.description || "",
      propertyType: listingData.property_type,
      addressLine: listingData.address_line,
      city: listingData.city,
      state: listingData.state || "",
      country: listingData.country,
      postalCode: listingData.postal_code || "",
      latitude: Number(listingData.latitude) || 39.191098,
      longitude: Number(listingData.longitude) || -106.817535,
      guests: listingData.guests,
      bedrooms: listingData.bedrooms,
      beds: listingData.beds,
      bathrooms: Number(listingData.bathrooms) || 1,
      pricePerNight: Number(listingData.price_per_night),
      cleaningFee: 250,
      serviceFee: 95,
      currency: listingData.currency,
      rating: avgRating,
      reviewsCount: reviews.length,
      host: {
        id: listingData.profiles?.id || "host-1",
        name: listingData.profiles?.full_name || "Host",
        avatarUrl: listingData.profiles?.avatar_url || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=250&q=80",
        bio: listingData.profiles?.bio || "",
        isSuperhost: listingData.profiles?.is_superhost || true,
        yearsHosting: 6,
        rating: 4.97,
        reviewsCount: 128,
      },
      photos,
      amenities,
      reviews,
    };

    if (!options?.allowDrafts) {
      await setCached(cacheKey, result, 300);
    }

    return result;
  } catch (err) {
    console.error(`Error loading listing [${id}]:`, err);
    throw err;
  }
}
