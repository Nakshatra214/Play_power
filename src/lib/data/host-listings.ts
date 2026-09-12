import "server-only";
import { supabaseAdmin } from "@/lib/supabase/server";
import { assertListingOwnership, AuthError } from "@/lib/auth/server";
import {
  CreateListingDraftInput,
  UpdateListingInput,
  validatePublishReadiness,
} from "@/lib/validation/schemas";
import { getCached, setCached, deleteCached, deletePattern } from "@/lib/redis";

async function invalidateListingCache(listingId: string): Promise<void> {
  await Promise.allSettled([
    deleteCached(`cache:listing:${listingId}`),
    deletePattern("cache:search:*"),
  ]);
}

export interface HostListingSummary {
  id: string;
  title: string;
  subtitle: string | null;
  propertyType: string;
  city: string;
  state: string | null;
  country: string;
  status: "draft" | "published" | "archived";
  pricePerNight: number;
  currency: string;
  guests: number;
  bedrooms: number;
  beds: number;
  bathrooms: number;
  heroPhotoUrl: string | null;
  photosCount: number;
  updatedAt: string;
  createdAt: string;
}

export interface AmenityOption {
  id: string;
  key: string;
  label: string;
  category: string | null;
  iconKey: string | null;
}

export interface HostListingPhoto {
  id: string;
  storagePath: string;
  roomLabel: string | null;
  caption: string | null;
  displayOrder: number;
  isHero: boolean;
  createdAt: string;
}

export interface HostListingDetail {
  id: string;
  hostId: string;
  title: string;
  subtitle: string | null;
  description: string | null;
  propertyType: string;
  addressLine: string;
  city: string;
  state: string | null;
  country: string;
  postalCode: string | null;
  latitude: number | null;
  longitude: number | null;
  guests: number;
  bedrooms: number;
  beds: number;
  bathrooms: number;
  pricePerNight: number;
  currency: string;
  status: "draft" | "published" | "archived";
  createdAt: string;
  updatedAt: string;
  photos: HostListingPhoto[];
  amenities: AmenityOption[];
}

/**
 * Returns all listings owned by the given host.
 */
export async function getHostListings(hostId: string): Promise<HostListingSummary[]> {
  const { data: rows, error } = await supabaseAdmin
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
      status,
      price_per_night,
      currency,
      guests,
      bedrooms,
      beds,
      bathrooms,
      updated_at,
      created_at,
      listing_photos (
        id,
        storage_path,
        display_order,
        is_hero
      )
    `
    )
    .eq("host_id", hostId)
    .is("deleted_at", null)
    .order("updated_at", { ascending: false });

  if (error) {
    console.error("Error loading host listings:", error);
    throw new Error(`Failed to load host listings: ${error.message}`);
  }

  interface RawPhoto {
    id: string;
    storage_path: string;
    display_order: number;
    is_hero: boolean;
  }

  interface RawListingRow {
    id: string;
    title: string;
    subtitle: string | null;
    property_type: string;
    city: string;
    state: string | null;
    country: string;
    status: "draft" | "published" | "archived";
    price_per_night: string | number;
    currency: string;
    guests: number;
    bedrooms: number;
    beds: number;
    bathrooms: string | number;
    updated_at: string;
    created_at: string;
    listing_photos?: RawPhoto[];
  }

  return ((rows || []) as unknown as RawListingRow[]).map((row) => {
    const photos = row.listing_photos || [];
    const sortedPhotos = [...photos].sort((a, b) => a.display_order - b.display_order);
    const heroPhoto = sortedPhotos.find((p) => p.is_hero) || sortedPhotos[0];

    return {
      id: row.id,
      title: row.title,
      subtitle: row.subtitle,
      propertyType: row.property_type,
      city: row.city,
      state: row.state,
      country: row.country,
      status: row.status,
      pricePerNight: Number(row.price_per_night),
      currency: row.currency,
      guests: row.guests,
      bedrooms: row.bedrooms,
      beds: row.beds,
      bathrooms: Number(row.bathrooms),
      heroPhotoUrl: heroPhoto?.storage_path || null,
      photosCount: photos.length,
      updatedAt: row.updated_at,
      createdAt: row.created_at,
    };
  });
}

/**
 * Returns complete listing details for the host owner (including drafts and photos).
 */
export async function getHostListingById(
  listingId: string,
  hostId: string
): Promise<HostListingDetail> {
  await assertListingOwnership(listingId, hostId);

  const { data: listing, error } = await supabaseAdmin
    .from("listings")
    .select(
      `
      *,
      listing_photos (*),
      listing_amenities (
        amenities (*)
      )
    `
    )
    .eq("id", listingId)
    .single();

  if (error || !listing) {
    throw new AuthError("NOT_FOUND", "Listing not found", 404);
  }

  interface RawDbAmenity {
    id: string;
    key: string;
    label: string;
    category: string | null;
    icon_key: string | null;
  }

  interface RawDbListingAmenity {
    amenities: RawDbAmenity | null;
  }

  interface RawDbPhoto {
    id: string;
    storage_path: string;
    room_label: string | null;
    caption: string | null;
    display_order: number;
    is_hero: boolean;
    created_at: string;
  }

  const rawPhotos = (listing.listing_photos || []) as RawDbPhoto[];
  const photos: HostListingPhoto[] = rawPhotos
    .sort((a, b) => a.display_order - b.display_order)
    .map((p) => ({
      id: p.id,
      storagePath: p.storage_path,
      roomLabel: p.room_label,
      caption: p.caption,
      displayOrder: p.display_order,
      isHero: p.is_hero,
      createdAt: p.created_at,
    }));

  const rawAmenities = (listing.listing_amenities || []) as RawDbListingAmenity[];
  const amenities: AmenityOption[] = rawAmenities
    .map((la) => la.amenities)
    .filter((a): a is RawDbAmenity => Boolean(a))
    .map((a) => ({
      id: a.id,
      key: a.key,
      label: a.label,
      category: a.category,
      iconKey: a.icon_key,
    }));

  return {
    id: listing.id,
    hostId: listing.host_id,
    title: listing.title,
    subtitle: listing.subtitle,
    description: listing.description,
    propertyType: listing.property_type,
    addressLine: listing.address_line,
    city: listing.city,
    state: listing.state,
    country: listing.country,
    postalCode: listing.postal_code,
    latitude: listing.latitude ? Number(listing.latitude) : null,
    longitude: listing.longitude ? Number(listing.longitude) : null,
    guests: listing.guests,
    bedrooms: listing.bedrooms,
    beds: listing.beds,
    bathrooms: Number(listing.bathrooms),
    pricePerNight: Number(listing.price_per_night),
    currency: listing.currency,
    status: listing.status,
    createdAt: listing.created_at,
    updatedAt: listing.updated_at,
    photos,
    amenities,
  };
}

/**
 * Creates a new listing in "draft" status.
 * host_id is strictly derived from the authenticated server identity.
 */
export async function createHostListingDraft(
  hostId: string,
  input: CreateListingDraftInput
): Promise<HostListingDetail> {
  const { data: newListing, error } = await supabaseAdmin
    .from("listings")
    .insert({
      host_id: hostId,
      title: input.title,
      subtitle: input.subtitle || `${input.propertyType} in ${input.city || "your city"}`,
      description: input.description || "",
      property_type: input.propertyType || "Entire villa",
      address_line: input.addressLine || "Address pending",
      city: input.city || "City pending",
      state: input.state || null,
      country: input.country || "United States",
      postal_code: input.postalCode || null,
      guests: input.guests || 1,
      bedrooms: input.bedrooms || 0,
      beds: input.beds || 1,
      bathrooms: input.bathrooms || 1.0,
      price_per_night: input.pricePerNight || 100,
      currency: input.currency || "USD",
      status: "draft",
    })
    .select()
    .single();

  if (error || !newListing) {
    console.error("Error creating listing draft:", error);
    throw new Error(`Failed to create listing draft: ${error?.message}`);
  }

  // Link amenities if provided
  if (input.amenityIds && input.amenityIds.length > 0) {
    const amenityInserts = input.amenityIds.map((amenityId) => ({
      listing_id: newListing.id,
      amenity_id: amenityId,
    }));
    await supabaseAdmin.from("listing_amenities").insert(amenityInserts);
  }

  return getHostListingById(newListing.id, hostId);
}

/**
 * Updates listing fields and synchronizes amenities.
 */
export async function updateHostListing(
  listingId: string,
  hostId: string,
  input: UpdateListingInput
): Promise<HostListingDetail> {
  await assertListingOwnership(listingId, hostId);

  const updates: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (input.title !== undefined) updates.title = input.title;
  if (input.subtitle !== undefined) updates.subtitle = input.subtitle;
  if (input.description !== undefined) updates.description = input.description;
  if (input.propertyType !== undefined) updates.property_type = input.propertyType;
  if (input.addressLine !== undefined) updates.address_line = input.addressLine;
  if (input.city !== undefined) updates.city = input.city;
  if (input.state !== undefined) updates.state = input.state;
  if (input.country !== undefined) updates.country = input.country;
  if (input.postalCode !== undefined) updates.postal_code = input.postalCode;
  if (input.guests !== undefined) updates.guests = input.guests;
  if (input.bedrooms !== undefined) updates.bedrooms = input.bedrooms;
  if (input.beds !== undefined) updates.beds = input.beds;
  if (input.bathrooms !== undefined) updates.bathrooms = input.bathrooms;
  if (input.pricePerNight !== undefined) updates.price_per_night = input.pricePerNight;
  if (input.currency !== undefined) updates.currency = input.currency;

  const { error } = await supabaseAdmin
    .from("listings")
    .update(updates)
    .eq("id", listingId);

  if (error) {
    console.error("Error updating listing:", error);
    throw new Error(`Failed to update listing: ${error.message}`);
  }

  // Synchronize amenities if an array was provided
  if (input.amenityIds !== undefined) {
    // Delete existing
    await supabaseAdmin.from("listing_amenities").delete().eq("listing_id", listingId);

    // Insert updated
    if (input.amenityIds.length > 0) {
      const inserts = input.amenityIds.map((amenityId) => ({
        listing_id: listingId,
        amenity_id: amenityId,
      }));
      await supabaseAdmin.from("listing_amenities").insert(inserts);
    }
  }

  await invalidateListingCache(listingId);
  return getHostListingById(listingId, hostId);
}

export class ListingNotReadyError extends AuthError {
  fields: Record<string, string>;
  missingFields: string[];

  constructor(message: string, fields: Record<string, string>, missingFields: string[]) {
    super("LISTING_NOT_READY", message, 422);
    this.name = "ListingNotReadyError";
    this.fields = fields;
    this.missingFields = missingFields;
  }
}

/**
 * Validates all publication requirements and transitions draft -> published.
 */
export async function publishListing(
  listingId: string,
  hostId: string
): Promise<HostListingDetail> {
  const listing = await getHostListingById(listingId, hostId);

  const validation = validatePublishReadiness({
    title: listing.title,
    description: listing.description,
    propertyType: listing.propertyType,
    addressLine: listing.addressLine,
    city: listing.city,
    country: listing.country,
    guests: listing.guests,
    bedrooms: listing.bedrooms,
    beds: listing.beds,
    bathrooms: listing.bathrooms,
    pricePerNight: listing.pricePerNight,
    photosCount: listing.photos.length,
  });

  if (!validation.ready) {
    throw new ListingNotReadyError(
      "Listing does not satisfy all publish requirements.",
      validation.errors,
      validation.missingFields
    );
  }

  const { error } = await supabaseAdmin
    .from("listings")
    .update({
      status: "published",
      updated_at: new Date().toISOString(),
    })
    .eq("id", listingId);

  if (error) {
    console.error("Error publishing listing:", error);
    throw new Error(`Failed to publish listing: ${error.message}`);
  }

  await invalidateListingCache(listingId);
  return getHostListingById(listingId, hostId);
}

/**
 * Archives a listing (published -> archived or draft -> archived).
 */
export async function archiveListing(
  listingId: string,
  hostId: string
): Promise<HostListingDetail> {
  await assertListingOwnership(listingId, hostId);

  const { error } = await supabaseAdmin
    .from("listings")
    .update({
      status: "archived",
      updated_at: new Date().toISOString(),
    })
    .eq("id", listingId);

  if (error) {
    console.error("Error archiving listing:", error);
    throw new Error(`Failed to archive listing: ${error.message}`);
  }

  await invalidateListingCache(listingId);
  return getHostListingById(listingId, hostId);
}

/**
 * Returns all available amenities from the lookup table.
 */
export async function getAvailableAmenities(): Promise<AmenityOption[]> {
  const cacheKey = "cache:amenities";
  const cached = await getCached<AmenityOption[]>(cacheKey);
  if (cached) {
    return cached;
  }

  const { data: rows, error } = await supabaseAdmin
    .from("amenities")
    .select("id, key, label, category, icon_key")
    .order("category", { ascending: true })
    .order("label", { ascending: true });

  if (error) {
    console.error("Error loading amenities:", error);
    throw new Error(`Failed to load amenities: ${error.message}`);
  }

  interface RawAmenity {
    id: string;
    key: string;
    label: string;
    category: string | null;
    icon_key: string | null;
  }

  const amenities = ((rows || []) as RawAmenity[]).map((r) => ({
    id: r.id,
    key: r.key,
    label: r.label,
    category: r.category,
    iconKey: r.icon_key,
  }));

  await setCached(cacheKey, amenities, 3600);

  return amenities;
}

/**
 * Adds a photo to a listing.
 */
export async function addListingPhoto(
  listingId: string,
  hostId: string,
  photo: {
    storagePath: string;
    roomLabel?: string | null;
    caption?: string | null;
    isHero?: boolean;
  }
): Promise<HostListingPhoto> {
  await assertListingOwnership(listingId, hostId);

  const { data: existingPhotos } = await supabaseAdmin
    .from("listing_photos")
    .select("id, is_hero, display_order")
    .eq("listing_id", listingId)
    .order("display_order", { ascending: false });

  const count = existingPhotos?.length || 0;
  const isFirst = count === 0;
  const shouldBeHero = photo.isHero ?? isFirst;

  if (shouldBeHero && count > 0) {
    await supabaseAdmin
      .from("listing_photos")
      .update({ is_hero: false })
      .eq("listing_id", listingId);
  }

  const nextOrder = count > 0 ? (existingPhotos![0].display_order ?? 0) + 1 : 0;

  const { data: inserted, error } = await supabaseAdmin
    .from("listing_photos")
    .insert({
      listing_id: listingId,
      storage_path: photo.storagePath,
      room_label: photo.roomLabel || null,
      caption: photo.caption || null,
      display_order: nextOrder,
      is_hero: shouldBeHero,
    })
    .select()
    .single();

  if (error || !inserted) {
    throw new Error(`Failed to save listing photo: ${error?.message}`);
  }

  await invalidateListingCache(listingId);

  return {
    id: inserted.id,
    storagePath: inserted.storage_path,
    roomLabel: inserted.room_label,
    caption: inserted.caption,
    displayOrder: inserted.display_order,
    isHero: inserted.is_hero,
    createdAt: inserted.created_at,
  };
}

/**
 * Deletes a photo from a listing and removes the underlying storage object.
 */
export async function deleteListingPhoto(
  listingId: string,
  photoId: string,
  hostId: string
): Promise<{ success: boolean }> {
  await assertListingOwnership(listingId, hostId);

  const { data: photo, error: fetchErr } = await supabaseAdmin
    .from("listing_photos")
    .select("id, storage_path, is_hero, listing_id")
    .eq("id", photoId)
    .eq("listing_id", listingId)
    .single();

  if (fetchErr || !photo) {
    throw new AuthError("NOT_FOUND", "Photo not found", 404);
  }

  const { error: delErr } = await supabaseAdmin
    .from("listing_photos")
    .delete()
    .eq("id", photoId);

  if (delErr) {
    throw new Error(`Failed to delete photo record: ${delErr.message}`);
  }

  // If deleted photo was hero, promote another photo if available
  if (photo.is_hero) {
    const { data: remaining } = await supabaseAdmin
      .from("listing_photos")
      .select("id")
      .eq("listing_id", listingId)
      .order("display_order", { ascending: true })
      .limit(1);

    if (remaining && remaining.length > 0) {
      await supabaseAdmin
        .from("listing_photos")
        .update({ is_hero: true })
        .eq("id", remaining[0].id);
    }
  }

  // Best-effort removal from Supabase Storage
  try {
    const bucketPrefix = "/storage/v1/object/public/listing-photos/";
    if (photo.storage_path.includes(bucketPrefix)) {
      const storageKey = photo.storage_path.split(bucketPrefix)[1];
      if (storageKey) {
        await supabaseAdmin.storage.from("listing-photos").remove([storageKey]);
      }
    }
  } catch (err) {
    console.warn("Could not delete file from Supabase storage:", err);
  }

  await invalidateListingCache(listingId);

  return { success: true };
}

/**
 * Reorders photos and updates hero flags.
 */
export async function reorderListingPhotos(
  listingId: string,
  hostId: string,
  items: { id: string; displayOrder: number; isHero?: boolean }[]
): Promise<HostListingPhoto[]> {
  await assertListingOwnership(listingId, hostId);

  for (const item of items) {
    const updatePayload: Record<string, unknown> = {
      display_order: item.displayOrder,
    };
    if (item.isHero !== undefined) {
      updatePayload.is_hero = item.isHero;
    }
    await supabaseAdmin
      .from("listing_photos")
      .update(updatePayload)
      .eq("id", item.id)
      .eq("listing_id", listingId);
  }

  await invalidateListingCache(listingId);

  const updatedListing = await getHostListingById(listingId, hostId);
  return updatedListing.photos;
}

