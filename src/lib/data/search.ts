import { supabase, isSupabaseConfigured } from "../supabase/client";
import { SearchParamsInput } from "../validation/schemas";
import { ListingSearchResult, SearchResponse } from "../types";
import { getCached, setCached } from "../redis";

interface DbPhoto {
  id: string;
  storage_path: string;
  display_order: number;
  is_hero: boolean;
}

interface DbAmenity {
  id: string;
  key: string;
  label: string;
}

interface DbListingAmenity {
  amenities: DbAmenity | null;
}

interface DbReview {
  rating: number;
}

export async function searchListings(params: SearchParamsInput): Promise<SearchResponse> {
  if (!isSupabaseConfigured) {
    throw new Error("Supabase is not configured. Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY.");
  }

  // Generate deterministic cache key based on sorted query parameters
  const sortedEntries = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== null && v !== "")
    .sort(([a], [b]) => a.localeCompare(b));
  const queryFingerprint = Buffer.from(JSON.stringify(sortedEntries)).toString("base64");
  const cacheKey = `cache:search:${queryFingerprint}`;

  const cached = await getCached<SearchResponse>(cacheKey);
  if (cached) {
    return cached;
  }

  const page = Math.max(1, params.page || 1);
  const limit = Math.min(50, Math.max(1, params.limit || 20));
  const offset = (page - 1) * limit;

  // 1. If amenities filter is provided, resolve listings matching ALL requested amenities (AND semantics)
  let matchingListingIdsFromAmenities: string[] | null = null;
  if (params.amenities && params.amenities.length > 0) {
    const { data: matchedRows, error: amenityError } = await supabase
      .from("listing_amenities")
      .select(`
        listing_id,
        amenities!inner (
          key
        )
      `)
      .in("amenities.key", params.amenities);

    if (amenityError) {
      console.error("Error checking listing amenities:", amenityError);
      throw new Error(`Failed to filter amenities: ${amenityError.message}`);
    }

    interface MatchedAmenityRow {
      listing_id: string;
      amenities: { key: string } | { key: string }[] | null;
    }

    const counts = new Map<string, number>();
    for (const row of (matchedRows || []) as unknown as MatchedAmenityRow[]) {
      const key = Array.isArray(row.amenities) ? row.amenities[0]?.key : row.amenities?.key;
      if (row.listing_id && key) {
        counts.set(row.listing_id, (counts.get(row.listing_id) || 0) + 1);
      }
    }

    matchingListingIdsFromAmenities = [...counts.entries()]
      .filter(([, count]) => count === params.amenities!.length)
      .map(([id]) => id);

    // If no listing possesses all requested amenities, return empty result immediately
    if (matchingListingIdsFromAmenities.length === 0) {
      const emptyResult: SearchResponse = {
        data: [],
        pagination: {
          page,
          limit,
          total: 0,
          totalPages: 0,
        },
      };
      await setCached(cacheKey, emptyResult, 60);
      return emptyResult;
    }
  }

  // 2. Build main query for published listings
  let query = supabase
    .from("listings")
    .select(
      `
      id,
      title,
      subtitle,
      property_type,
      city,
      state,
      country,
      guests,
      bedrooms,
      beds,
      bathrooms,
      price_per_night,
      currency,
      created_at,
      listing_photos (
        id,
        storage_path,
        display_order,
        is_hero
      ),
      listing_amenities (
        amenities (
          id,
          key,
          label
        )
      ),
      reviews (
        rating
      )
    `,
      { count: "exact" }
    )
    .eq("status", "published")
    .is("deleted_at", null);

  // Apply amenities intersection if present
  if (matchingListingIdsFromAmenities !== null) {
    query = query.in("id", matchingListingIdsFromAmenities);
  }

  // Destination filter (matches city, state, country, or title)
  if (params.destination) {
    const sanitized = params.destination.replace(/[%_,]/g, "").trim();
    if (sanitized) {
      query = query.or(
        `city.ilike.%${sanitized}%,state.ilike.%${sanitized}%,country.ilike.%${sanitized}%,title.ilike.%${sanitized}%`
      );
    }
  }

  // Capacity filter: guests must accommodate adults + children
  const requiredGuests = (params.adults || 1) + (params.children || 0);
  if (requiredGuests > 0) {
    query = query.gte("guests", requiredGuests);
  }

  // Price range filters
  if (params.minPrice !== undefined) {
    query = query.gte("price_per_night", params.minPrice);
  }
  if (params.maxPrice !== undefined) {
    query = query.lte("price_per_night", params.maxPrice);
  }

  // Property type filter
  if (params.propertyType) {
    query = query.ilike("property_type", `%${params.propertyType.trim()}%`);
  }

  // Room / bed filters
  if (params.bedrooms !== undefined) {
    query = query.gte("bedrooms", params.bedrooms);
  }
  if (params.beds !== undefined) {
    query = query.gte("beds", params.beds);
  }
  if (params.bathrooms !== undefined) {
    query = query.gte("bathrooms", params.bathrooms);
  }

  // Safe sorting
  switch (params.sortBy) {
    case "price_asc":
      query = query.order("price_per_night", { ascending: true });
      break;
    case "price_desc":
      query = query.order("price_per_night", { ascending: false });
      break;
    case "newest":
      query = query.order("created_at", { ascending: false });
      break;
    case "recommended":
    default:
      query = query.order("created_at", { ascending: false });
      break;
  }

  // Apply database pagination
  query = query.range(offset, offset + limit - 1);

  const { data: rows, count, error } = await query;

  if (error) {
    console.error("Database search error:", error);
    throw new Error(`Database search query failed: ${error.message}`);
  }

  const total = count ?? (rows ? rows.length : 0);
  const totalPages = Math.ceil(total / limit);

  interface RawDbListingRow {
    id: string;
    title: string;
    subtitle: string | null;
    property_type: string;
    city: string;
    state: string | null;
    country: string;
    guests: number;
    bedrooms: number;
    beds: number;
    bathrooms: string | number;
    price_per_night: string | number;
    currency: string;
    created_at: string;
    listing_photos?: DbPhoto[];
    listing_amenities?: DbListingAmenity[];
    reviews?: DbReview[];
  }

  // Normalize results
  let results: ListingSearchResult[] = (rows || []).map((listing: unknown) => {
    const row = listing as RawDbListingRow;
    const rawPhotos = (row.listing_photos || []) as DbPhoto[];
    const sortedPhotos = rawPhotos.sort((a, b) => a.display_order - b.display_order);
    const heroPhoto = sortedPhotos.find((p) => p.is_hero) || sortedPhotos[0];
    const photoUrls = sortedPhotos.map((p) => p.storage_path);

    const rawAmenities = (row.listing_amenities || []) as DbListingAmenity[];
    const amenityKeys = rawAmenities
      .map((la) => la.amenities?.key)
      .filter((k): k is string => Boolean(k));

    const rawReviews = (row.reviews || []) as DbReview[];
    const avgRating =
      rawReviews.length > 0
        ? Number((rawReviews.reduce((acc, r) => acc + r.rating, 0) / rawReviews.length).toFixed(2))
        : 4.95; // Default display rating if no reviews yet

    return {
      id: row.id,
      title: row.title,
      subtitle: row.subtitle || `${row.property_type} in ${row.city}, ${row.state || row.country}`,
      propertyType: row.property_type,
      city: row.city,
      state: row.state || "",
      country: row.country,
      guests: row.guests,
      bedrooms: row.bedrooms,
      beds: row.beds,
      bathrooms: Number(row.bathrooms) || 1,
      pricePerNight: Number(row.price_per_night),
      currency: row.currency,
      rating: avgRating,
      reviewsCount: rawReviews.length,
      heroPhotoUrl: heroPhoto?.storage_path || "https://images.unsplash.com/photo-1542314831-c6a4d2729a73?auto=format&fit=crop&w=1200&q=80",
      photos: photoUrls.length > 0 ? photoUrls : ["https://images.unsplash.com/photo-1542314831-c6a4d2729a73?auto=format&fit=crop&w=1200&q=80"],
      amenityKeys,
      createdAt: row.created_at,
    };
  });

  // Filter by rating if requested
  if (params.rating !== undefined) {
    results = results.filter((r) => r.rating >= params.rating!);
  }

  // Sort by rating in-memory if rating sort requested
  if (params.sortBy === "rating") {
    results.sort((a, b) => b.rating - a.rating);
  }

  const searchResponse: SearchResponse = {
    data: results,
    pagination: {
      page,
      limit,
      total,
      totalPages,
    },
  };

  await setCached(cacheKey, searchResponse, 60);

  return searchResponse;
}
