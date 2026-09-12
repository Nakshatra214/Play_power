import "server-only";
import { supabaseAdmin, isSupabaseAdminConfigured } from "@/lib/supabase/server";
import { client } from "@/db";
import {
  calculateBookingQuote,
  validateDateRange,
  BookingQuote,
} from "@/lib/booking/pricing";
import { assertValidTransition, isCancellable } from "@/lib/booking/lifecycle";
import { PAYMENT_HOLD_DURATION_MS } from "@/lib/payments/config";
import { createStripeRefund } from "@/lib/payments/service";
import { createNotification } from "@/lib/data/notifications";
import { sendCancellationEmailForBooking } from "@/lib/email/service";

export class BookingError extends Error {
  constructor(
    public code: string,
    message: string,
    public statusCode: number = 400
  ) {
    super(message);
    this.name = "BookingError";
  }
}

export interface BookingSummary {
  id: string;
  listingId: string;
  guestId: string;
  checkIn: string;
  checkOut: string;
  guestsCount: number;
  status: "pending" | "confirmed" | "cancelled" | "completed";
  totalPrice: number;
  currency: string;
  createdAt: string;
  idempotencyKey?: string | null;
  paymentStatus?: string;
  paymentIntentId?: string | null;
  paymentExpiresAt?: string | null;
  paidAt?: string | null;
  refundId?: string | null;
  listing: {
    id: string;
    title: string;
    subtitle: string | null;
    propertyType: string;
    city: string;
    state: string | null;
    country: string;
    heroPhotoUrl: string | null;
    pricePerNight: number;
  };
}

export interface BookingDetail extends BookingSummary {
  nights: number;
  cleaningFee: number;
  serviceFee: number;
  subtotal: number;
  listing: BookingSummary["listing"] & {
    addressLine: string;
    bedrooms: number;
    beds: number;
    bathrooms: number;
    host: {
      id: string;
      fullName: string;
      avatarUrl: string | null;
    };
  };
  guest: {
    id: string;
    fullName: string;
    avatarUrl: string | null;
  };
}

export interface HostReservationSummary {
  id: string;
  listingId: string;
  guestId: string;
  checkIn: string;
  checkOut: string;
  guestsCount: number;
  status: "pending" | "confirmed" | "cancelled" | "completed";
  totalPrice: number;
  currency: string;
  createdAt: string;
  paymentStatus?: string;
  paymentExpiresAt?: string | null;
  paidAt?: string | null;
  listing: {
    id: string;
    title: string;
    propertyType: string;
    city: string;
    country: string;
    heroPhotoUrl: string | null;
  };
  guest: {
    id: string;
    fullName: string;
    avatarUrl: string | null;
  };
}

export interface CreateBookingInput {
  listingId: string;
  guestId: string;
  checkIn: string;
  checkOut: string;
  guestsCount: number;
  idempotencyKey?: string | null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabaseClient?: any;
}

export interface CreateBookingResult {
  booking: BookingSummary;
  isDuplicate: boolean;
  quote: BookingQuote;
}

interface RawPhoto {
  storage_path: string;
  is_hero: boolean;
  display_order: number;
}

interface RawProfile {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
}

interface RawListing {
  id: string;
  host_id?: string;
  title: string;
  subtitle: string | null;
  property_type: string;
  address_line?: string;
  city: string;
  state: string | null;
  country: string;
  bedrooms?: number;
  beds?: number;
  bathrooms?: number | string;
  price_per_night: number | string;
  currency?: string;
  profiles?: RawProfile | RawProfile[] | null;
  listing_photos?: RawPhoto[];
}

interface RawBooking {
  id: string;
  listing_id: string;
  guest_id: string;
  check_in: string;
  check_out: string;
  guests_count: number;
  status: "pending" | "confirmed" | "cancelled" | "completed";
  total_price: number | string;
  currency: string;
  created_at: string;
  idempotency_key?: string | null;
  payment_status?: string;
  payment_intent_id?: string | null;
  payment_expires_at?: string | null;
  paid_at?: string | null;
  payment_failure_reason?: string | null;
  refund_id?: string | null;
  listings?: RawListing | RawListing[] | null;
  guest?: RawProfile | RawProfile[] | null;
}

function getSingle<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null;
  if (Array.isArray(val)) return val[0] || null;
  return val;
}

/**
 * Checks if a listing has any overlapping confirmed bookings or active pending holds for [checkIn, checkOut).
 */
/**
 * Checks if a listing has any overlapping confirmed bookings or active pending holds for [checkIn, checkOut).
 */
export async function checkListingAvailability(
  listingId: string,
  checkIn: string,
  checkOut: string,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabaseClient?: any
): Promise<boolean> {
  const now = new Date().toISOString();

  // Try direct PostgreSQL check first (handles unconstrained RLS, fast advisory query)
  if (client) {
    try {
      const conflicts = await client`
        SELECT id FROM bookings
        WHERE listing_id = ${listingId}
          AND (
            status = 'confirmed'
            OR (status = 'pending' AND (payment_expires_at IS NULL OR payment_expires_at > ${now}))
          )
          AND check_in < ${checkOut}
          AND check_out > ${checkIn}
        LIMIT 1;
      `;
      return conflicts.length === 0;
    } catch (pgErr) {
      console.warn("Direct PostgreSQL availability check failed, falling back to Supabase API:", pgErr);
    }
  }

  const activeClient = isSupabaseAdminConfigured ? supabaseAdmin : (supabaseClient || supabaseAdmin);

  // 1. Check for overlapping confirmed bookings
  const { data: confirmedData, error: confError } = await activeClient
    .from("bookings")
    .select("id")
    .eq("listing_id", listingId)
    .eq("status", "confirmed")
    .lt("check_in", checkOut)
    .gt("check_out", checkIn)
    .limit(1);

  if (confError) {
    console.error("Error checking confirmed availability:", confError);
    throw new BookingError("DATABASE_ERROR", "Failed to verify listing availability.", 500);
  }

  if (confirmedData && confirmedData.length > 0) {
    return false;
  }

  // 2. Check for active, non-expired pending reservation holds
  const { data: pendingData, error: pendError } = await activeClient
    .from("bookings")
    .select("id")
    .eq("listing_id", listingId)
    .eq("status", "pending")
    .or(`payment_expires_at.is.null,payment_expires_at.gt.${now}`)
    .lt("check_in", checkOut)
    .gt("check_out", checkIn)
    .limit(1);

  if (pendError) {
    console.error("Error checking pending availability:", pendError);
    throw new BookingError("DATABASE_ERROR", "Failed to verify listing availability.", 500);
  }

  return !pendingData || pendingData.length === 0;
}

/**
 * Retrieves unavailable date intervals for a listing to display on the calendar.
 * Returns only date intervals without any guest PII.
 */
export async function getListingUnavailableDates(
  listingId: string,
  fromDate?: string
): Promise<{ checkIn: string; checkOut: string }[]> {
  const today = fromDate || new Date().toISOString().split("T")[0];
  const now = new Date().toISOString();

  // Try direct PostgreSQL first
  if (client) {
    try {
      const rows = await client`
        SELECT check_in, check_out FROM bookings
        WHERE listing_id = ${listingId}
          AND (
            status = 'confirmed'
            OR (status = 'pending' AND (payment_expires_at IS NULL OR payment_expires_at > ${now}))
          )
          AND check_out >= ${today}
        ORDER BY check_in ASC;
      `;
      return rows.map((row) => ({
        checkIn: typeof row.check_in === "string" ? row.check_in : new Date(row.check_in).toISOString().split("T")[0],
        checkOut: typeof row.check_out === "string" ? row.check_out : new Date(row.check_out).toISOString().split("T")[0],
      }));
    } catch (pgErr) {
      console.warn("Direct PostgreSQL getListingUnavailableDates failed, falling back to Supabase API:", pgErr);
    }
  }

  // Confirmed bookings
  const { data: confirmed, error: confError } = await supabaseAdmin
    .from("bookings")
    .select("check_in, check_out")
    .eq("listing_id", listingId)
    .eq("status", "confirmed")
    .gte("check_out", today)
    .order("check_in", { ascending: true });

  if (confError) {
    console.error("Error retrieving confirmed unavailable dates:", confError);
    throw new BookingError("DATABASE_ERROR", "Failed to retrieve calendar availability.", 500);
  }

  // Active non-expired pending holds
  const { data: pending } = await supabaseAdmin
    .from("bookings")
    .select("check_in, check_out")
    .eq("listing_id", listingId)
    .eq("status", "pending")
    .or(`payment_expires_at.is.null,payment_expires_at.gt.${now}`)
    .gte("check_out", today)
    .order("check_in", { ascending: true });

  const combined = [...(confirmed || []), ...(pending || [])];
  return combined.map((row) => ({
    checkIn: row.check_in,
    checkOut: row.check_out,
  }));
}

/**
 * Authoritative Server-Side Booking Creation with PostgreSQL Exclusion & Idempotency.
 */
export async function createBookingAtomic(
  input: CreateBookingInput
): Promise<CreateBookingResult> {
  const { listingId, guestId, checkIn, checkOut, guestsCount, idempotencyKey, supabaseClient } = input;

  // 1. Idempotency Check: if same key provided by this guest, return existing booking
  if (idempotencyKey) {
    const { data: rawExisting } = await (supabaseClient || supabaseAdmin)
      .from("bookings")
      .select(
        `
        id,
        listing_id,
        guest_id,
        check_in,
        check_out,
        guests_count,
        status,
        total_price,
        currency,
        created_at,
        idempotency_key,
        listings (
          id,
          title,
          subtitle,
          property_type,
          city,
          state,
          country,
          price_per_night,
          listing_photos (
            storage_path,
            is_hero,
            display_order
          )
        )
      `
      )
      .eq("guest_id", guestId)
      .eq("idempotency_key", idempotencyKey)
      .maybeSingle();

    if (rawExisting) {
      const existingBooking = rawExisting as unknown as RawBooking;
      const listing = getSingle(existingBooking.listings);
      if (listing) {
        const quote = calculateBookingQuote({
          pricePerNight: Number(listing.price_per_night),
          checkIn: existingBooking.check_in,
          checkOut: existingBooking.check_out,
          currency: existingBooking.currency,
        });

        return {
          booking: mapRawBookingToSummary(existingBooking),
          isDuplicate: true,
          quote,
        };
      }
    }
  }

  // 2. Validate dates
  const dateValidation = validateDateRange(checkIn, checkOut);
  if (!dateValidation.valid) {
    throw new BookingError("INVALID_DATES", dateValidation.error || "Invalid booking dates.", 422);
  }

  // 3. Retrieve listing and verify published status
  const { data: listing, error: listingError } = await (supabaseClient || supabaseAdmin)
    .from("listings")
    .select(
      `
      id,
      host_id,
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
      deleted_at,
      listing_photos (
        storage_path,
        is_hero,
        display_order
      )
    `
    )
    .eq("id", listingId)
    .single();

  if (listingError || !listing || listing.deleted_at) {
    throw new BookingError("LISTING_NOT_FOUND", "The requested listing does not exist.", 404);
  }

  if (listing.status !== "published") {
    throw new BookingError(
      "LISTING_NOT_BOOKABLE",
      `Cannot book listing in '${listing.status}' status. Only published listings are available.`,
      409
    );
  }

  // Prevent host from reserving their own listing
  if (listing.host_id === guestId) {
    throw new BookingError(
      "OWN_LISTING_BOOKING",
      "You cannot create a reservation for a property you host.",
      400
    );
  }

  // 4. Validate guest count against listing capacity
  if (guestsCount < 1) {
    throw new BookingError("INVALID_GUESTS", "At least 1 guest is required.", 422);
  }
  if (guestsCount > listing.guests) {
    throw new BookingError(
      "GUEST_CAPACITY_EXCEEDED",
      `This listing accommodates a maximum of ${listing.guests} guests.`,
      422
    );
  }

  // 5. Server-Authoritative Quote Calculation
  const quote = calculateBookingQuote({
    pricePerNight: Number(listing.price_per_night),
    checkIn,
    checkOut,
    currency: listing.currency,
  });

  // 6. Pre-check availability
  const isAvailable = await checkListingAvailability(listingId, checkIn, checkOut, supabaseClient);
  if (!isAvailable) {
    throw new BookingError(
      "BOOKING_CONFLICT",
      "The requested dates are no longer available for this property.",
      409
    );
  }

  // 7. Ensure profile exists for guest
  try {
    const activeProfileClient = supabaseClient || supabaseAdmin;
    const { data: profile } = await activeProfileClient
      .from("profiles")
      .select("id")
      .eq("id", guestId)
      .maybeSingle();

    if (!profile && isSupabaseAdminConfigured) {
      await supabaseAdmin
        .from("profiles")
        .upsert(
          {
            id: guestId,
            full_name: "Guest",
            role: "guest",
          },
          { onConflict: "id", ignoreDuplicates: true }
        );
    }
  } catch (profErr) {
    console.warn("Non-fatal profile sync check:", profErr);
  }

  // 8. Atomic Insert into PostgreSQL with hold window and advisory lock
  const paymentExpiresAt = new Date(Date.now() + PAYMENT_HOLD_DURATION_MS).toISOString();

  if (client) {
    try {
      const result = await client.begin(async (sql) => {
        // Advisory transaction lock serialized per listing
        await sql`SELECT pg_advisory_xact_lock(hashtext(${listingId}))`;

        // Availability check inside serialized lock
        const now = new Date().toISOString();
        const conflicts = await sql`
          SELECT id FROM bookings
          WHERE listing_id = ${listingId}
            AND (
              status = 'confirmed'
              OR (status = 'pending' AND (payment_expires_at IS NULL OR payment_expires_at > ${now}))
            )
            AND check_in < ${checkOut}
            AND check_out > ${checkIn}
          LIMIT 1;
        `;

        if (conflicts.length > 0) {
          throw new BookingError(
            "BOOKING_CONFLICT",
            "The requested dates are no longer available for this property.",
            409
          );
        }

        const [inserted] = await sql`
          INSERT INTO bookings (
            listing_id, guest_id, check_in, check_out, guests_count,
            total_price, currency, status, payment_status, payment_expires_at, idempotency_key
          ) VALUES (
            ${listingId}, ${guestId}, ${checkIn}, ${checkOut}, ${guestsCount},
            ${quote.total}, ${quote.currency}, 'pending', 'pending', ${paymentExpiresAt}, ${idempotencyKey || null}
          )
          RETURNING id, listing_id, guest_id, check_in, check_out, guests_count,
                    status, total_price, currency, payment_status, payment_expires_at,
                    created_at, idempotency_key;
        `;

        return inserted;
      });

      return {
        booking: mapRawBookingToSummary({ ...result, listings: listing }),
        isDuplicate: false,
        quote,
      };
    } catch (err: unknown) {
      if (err instanceof BookingError) throw err;

      const pgErr = typeof err === "object" && err !== null ? (err as { code?: string; message?: string }) : {};

      // PostgreSQL GIST exclusion constraint violation
      if (
        pgErr.code === "23P01" ||
        pgErr.message?.includes("no_overlapping_confirmed_bookings")
      ) {
        throw new BookingError(
          "BOOKING_CONFLICT",
          "The requested dates are no longer available for this property.",
          409
        );
      }

      // Idempotency unique conflict (23505 on idx_bookings_guest_idempotency)
      if (pgErr.code === "23505" && idempotencyKey) {
        const { data: deduplicated } = await (supabaseClient || supabaseAdmin)
          .from("bookings")
          .select(
            `
            id,
            listing_id,
            guest_id,
            check_in,
            check_out,
            guests_count,
            status,
            payment_status,
            payment_intent_id,
            payment_expires_at,
            total_price,
            currency,
            created_at,
            idempotency_key
          `
          )
          .eq("guest_id", guestId)
          .eq("idempotency_key", idempotencyKey)
          .single();

        if (deduplicated) {
          return {
            booking: mapRawBookingToSummary({ ...deduplicated, listings: listing }),
            isDuplicate: true,
            quote,
          };
        }
      }

      console.warn("Direct PostgreSQL transaction failed, falling back to Supabase client:", err);
    }
  }

  // Fallback via Supabase REST client (resilient in serverless / cloud environments)
  const restClient = isSupabaseAdminConfigured ? supabaseAdmin : (supabaseClient || supabaseAdmin);

  const insertPayload = {
    listing_id: listingId,
    guest_id: guestId,
    check_in: checkIn,
    check_out: checkOut,
    guests_count: guestsCount,
    total_price: quote.total,
    currency: quote.currency,
    status: "pending",
    payment_status: "pending",
    payment_expires_at: paymentExpiresAt,
    idempotency_key: idempotencyKey || null,
  };

  const bookingSelectCols = `
    id,
    listing_id,
    guest_id,
    check_in,
    check_out,
    guests_count,
    status,
    payment_status,
    payment_expires_at,
    total_price,
    currency,
    created_at,
    idempotency_key
  `;

  let { data: insertedBooking, error: insertError } = await restClient
    .from("bookings")
    .insert(insertPayload)
    .select(bookingSelectCols)
    .single();

  // If primary client hit an RLS policy violation and an authenticated user client is available, retry with user client
  if (insertError && insertError.code === "42501" && supabaseClient && restClient !== supabaseClient) {
    console.warn("Admin insert failed RLS, retrying with authenticated user session client...");
    const userResult = await supabaseClient
      .from("bookings")
      .insert(insertPayload)
      .select(bookingSelectCols)
      .single();

    insertedBooking = userResult.data;
    insertError = userResult.error;
  }

  if (insertError) {
    if (
      insertError.code === "23P01" ||
      insertError.message?.includes("no_overlapping_confirmed_bookings")
    ) {
      throw new BookingError(
        "BOOKING_CONFLICT",
        "The requested dates are no longer available for this property.",
        409
      );
    }

    if (
      insertError.code === "23505" &&
      idempotencyKey &&
      insertError.message?.includes("idx_bookings_guest_idempotency")
    ) {
      const { data: deduplicated } = await (supabaseClient || supabaseAdmin)
        .from("bookings")
        .select(bookingSelectCols)
        .eq("guest_id", guestId)
        .eq("idempotency_key", idempotencyKey)
        .single();

      if (deduplicated) {
        return {
          booking: mapRawBookingToSummary({ ...deduplicated, listings: listing }),
          isDuplicate: true,
          quote,
        };
      }
    }

    console.error("Database insert error:", insertError);
    throw new BookingError(
      "DATABASE_ERROR",
      insertError.message || "Unable to create reservation at this time. Please try again.",
      500
    );
  }

  return {
    booking: mapRawBookingToSummary({ ...insertedBooking, listings: listing }),
    isDuplicate: false,
    quote,
  };
}

/**
 * Retrieves all bookings belonging to an authenticated guest with optional status filter.
 */
export async function getGuestBookings(
  guestId: string,
  filter?: "upcoming" | "past" | "cancelled" | "all",
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabaseClient?: any
): Promise<BookingSummary[]> {
  const activeClient = isSupabaseAdminConfigured ? supabaseAdmin : (supabaseClient || supabaseAdmin);
  let query = activeClient
    .from("bookings")
    .select(
      `
      id,
      listing_id,
      guest_id,
      check_in,
      check_out,
      guests_count,
      status,
      total_price,
      currency,
      created_at,
      idempotency_key,
      listings (
        id,
        title,
        subtitle,
        property_type,
        city,
        state,
        country,
        price_per_night,
        listing_photos (
          storage_path,
          is_hero,
          display_order
        )
      )
    `
    )
    .eq("guest_id", guestId)
    .order("created_at", { ascending: false });

  const today = new Date().toISOString().split("T")[0];

  if (filter === "cancelled") {
    query = query.eq("status", "cancelled");
  } else if (filter === "upcoming") {
    query = query.eq("status", "confirmed").gte("check_out", today);
  } else if (filter === "past") {
    query = query.eq("status", "confirmed").lt("check_out", today);
  }

  const { data, error } = await query;

  if (error) {
    console.error("Error retrieving guest bookings:", error);
    throw new BookingError("DATABASE_ERROR", "Failed to retrieve guest trips.", 500);
  }

  return (data || []).map((row: any) => mapRawBookingToSummary(row));
}

/**
 * Retrieves full details of a specific booking, verifying access for either guest or host.
 */
export async function getBookingDetail(
  bookingId: string,
  userId: string,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabaseClient?: any
): Promise<BookingDetail> {
  const activeClient = isSupabaseAdminConfigured ? supabaseAdmin : (supabaseClient || supabaseAdmin);
  const { data: rawBooking, error } = await activeClient
    .from("bookings")
    .select(
      `
      id,
      listing_id,
      guest_id,
      check_in,
      check_out,
      guests_count,
      status,
      payment_status,
      payment_intent_id,
      payment_expires_at,
      paid_at,
      refund_id,
      total_price,
      currency,
      created_at,
      idempotency_key,
      listings (
        id,
        host_id,
        title,
        subtitle,
        property_type,
        address_line,
        city,
        state,
        country,
        bedrooms,
        beds,
        bathrooms,
        price_per_night,
        profiles:host_id (
          id,
          full_name,
          avatar_url
        ),
        listing_photos (
          storage_path,
          is_hero,
          display_order
        )
      ),
      guest:profiles!bookings_guest_id_fkey (
        id,
        full_name,
        avatar_url
      )
    `
    )
    .eq("id", bookingId)
    .single();

  if (error || !rawBooking) {
    throw new BookingError("BOOKING_NOT_FOUND", "Reservation not found.", 404);
  }

  const booking = rawBooking as unknown as RawBooking;
  const listing = getSingle(booking.listings);

  if (!listing) {
    throw new BookingError("BOOKING_NOT_FOUND", "Associated listing not found.", 404);
  }

  const isGuest = booking.guest_id === userId;
  const isHost = listing.host_id === userId;

  if (!isGuest && !isHost) {
    throw new BookingError("FORBIDDEN", "You do not have permission to view this reservation.", 403);
  }

  const quote = calculateBookingQuote({
    pricePerNight: Number(listing.price_per_night),
    checkIn: booking.check_in,
    checkOut: booking.check_out,
    currency: booking.currency,
  });

  const photos = listing.listing_photos || [];
  const sortedPhotos = [...photos].sort((a, b) => a.display_order - b.display_order);
  const heroPhoto = sortedPhotos.find((p) => p.is_hero) || sortedPhotos[0];

  const hostProfile = getSingle(listing.profiles);
  const guestProfile = getSingle(booking.guest);

  return {
    id: booking.id,
    listingId: booking.listing_id,
    guestId: booking.guest_id,
    checkIn: booking.check_in,
    checkOut: booking.check_out,
    guestsCount: booking.guests_count,
    status: booking.status,
    paymentStatus: booking.payment_status || "pending",
    paymentIntentId: booking.payment_intent_id || null,
    paymentExpiresAt: booking.payment_expires_at || null,
    paidAt: booking.paid_at || null,
    refundId: booking.refund_id || null,
    totalPrice: Number(booking.total_price),
    currency: booking.currency,
    createdAt: booking.created_at,
    idempotencyKey: booking.idempotency_key,
    nights: quote.nights,
    subtotal: quote.subtotal,
    cleaningFee: quote.cleaningFee,
    serviceFee: quote.serviceFee,
    listing: {
      id: listing.id,
      title: listing.title,
      subtitle: listing.subtitle,
      propertyType: listing.property_type,
      addressLine: listing.address_line || "",
      city: listing.city,
      state: listing.state,
      country: listing.country,
      bedrooms: listing.bedrooms || 0,
      beds: listing.beds || 1,
      bathrooms: Number(listing.bathrooms || 1),
      pricePerNight: Number(listing.price_per_night),
      heroPhotoUrl: heroPhoto?.storage_path || null,
      host: {
        id: hostProfile?.id || listing.host_id || "",
        fullName: hostProfile?.full_name || "Host",
        avatarUrl: hostProfile?.avatar_url || null,
      },
    },
    guest: {
      id: guestProfile?.id || booking.guest_id,
      fullName: guestProfile?.full_name || "Guest",
      avatarUrl: guestProfile?.avatar_url || null,
    },
  };
}

/**
 * Safe cancellation of a reservation.
 * Enforces:
 * 1. User is the guest or the listing's host.
 * 2. Current status allows cancellation.
 * 3. Status transitions atomically to 'cancelled'.
 */
export async function cancelBooking(
  bookingId: string,
  userId: string
): Promise<BookingSummary> {
  // 1. Fetch booking with listing
  const { data: rawBooking, error } = await supabaseAdmin
    .from("bookings")
    .select(
      `
      id,
      listing_id,
      guest_id,
      check_in,
      check_out,
      guests_count,
      status,
      payment_status,
      payment_intent_id,
      payment_expires_at,
      paid_at,
      payment_failure_reason,
      refund_id,
      cancelled_at,
      total_price,
      currency,
      created_at,
      idempotency_key,
      listings (
        id,
        host_id,
        title,
        subtitle,
        property_type,
        city,
        state,
        country,
        price_per_night,
        listing_photos (
          storage_path,
          is_hero,
          display_order
        )
      )
    `
    )
    .eq("id", bookingId)
    .single();

  if (error || !rawBooking) {
    throw new BookingError("BOOKING_NOT_FOUND", "Reservation not found.", 404);
  }

  const booking = rawBooking as unknown as RawBooking;
  const listing = getSingle(booking.listings);

  if (!listing) {
    throw new BookingError("BOOKING_NOT_FOUND", "Associated listing not found.", 404);
  }

  const isGuest = booking.guest_id === userId;
  const isHost = listing.host_id === userId;

  if (!isGuest && !isHost) {
    throw new BookingError("FORBIDDEN", "You do not have permission to cancel this reservation.", 403);
  }

  if (!isCancellable(booking.status)) {
    throw new BookingError(
      "INVALID_STATE",
      `Cannot cancel reservation with status '${booking.status}'.`,
      422
    );
  }

  assertValidTransition(booking.status, "cancelled");

  // If paid with Stripe and has a payment_intent_id, process refund through Stripe service
  if (booking.payment_status === "succeeded" && booking.payment_intent_id) {
    await createStripeRefund(bookingId, userId);
  } else if (booking.payment_status === "succeeded" || booking.payment_status === "legacy_confirmed") {
    // Paid booking without active Stripe PI (e.g. test mode or legacy)
    const { error: updateError } = await supabaseAdmin
      .from("bookings")
      .update({
        status: "cancelled",
        payment_status: "refunded",
        cancelled_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", bookingId);

    if (updateError) {
      console.error("Error cancelling booking:", updateError);
      throw new BookingError("DATABASE_ERROR", "Failed to cancel reservation.", 500);
    }
  } else {
    const { error: updateError } = await supabaseAdmin
      .from("bookings")
      .update({
        status: "cancelled",
        payment_status: "cancelled",
        cancelled_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", bookingId);

    if (updateError) {
      console.error("Error cancelling booking:", updateError);
      throw new BookingError("DATABASE_ERROR", "Failed to cancel reservation.", 500);
    }
  }

  const { data: updated, error: fetchUpdatedError } = await supabaseAdmin
    .from("bookings")
    .select(
      `
      id,
      listing_id,
      guest_id,
      check_in,
      check_out,
      guests_count,
      status,
      payment_status,
      payment_intent_id,
      payment_expires_at,
      paid_at,
      refund_id,
      total_price,
      currency,
      created_at,
      idempotency_key
    `
    )
    .eq("id", bookingId)
    .single();

  if (fetchUpdatedError || !updated) {
    throw new BookingError("DATABASE_ERROR", "Failed to load updated reservation.", 500);
  }

  // Dispatch cancellation notification
  const notifyRecipientId = userId === rawBooking.guest_id ? listing.host_id : rawBooking.guest_id;
  if (notifyRecipientId) {
    createNotification({
      userId: notifyRecipientId,
      type: "booking_cancelled",
      title: "Reservation Cancelled",
      body: `Reservation for "${listing.title}" (${rawBooking.check_in} to ${rawBooking.check_out}) was cancelled.`,
      href: userId === rawBooking.guest_id ? "/host/reservations" : `/trips/${bookingId}`,
      idempotencyKey: `notif_cancel_${bookingId}`,
      metadata: { bookingId },
    }).catch((err) => console.warn("Could not dispatch cancellation notification:", err));
  }

  // Dispatch cancellation confirmation email via Resend
  sendCancellationEmailForBooking({
    bookingId,
    guestId: rawBooking.guest_id,
    listingTitle: listing.title || "PlayPower Stay",
    checkIn: rawBooking.check_in,
    checkOut: rawBooking.check_out,
    refundAmount: updated.payment_status === "refunded" ? Number(updated.total_price) : 0,
    currency: updated.currency || "INR",
  }).catch((err) => console.warn("Could not dispatch cancellation email:", err));

  return mapRawBookingToSummary({ ...updated, listings: listing });
}

/**
 * Retrieves all reservations for listings owned by a host.
 */
export async function getHostReservations(
  hostId: string,
  statusFilter?: string
): Promise<HostReservationSummary[]> {
  let query = supabaseAdmin
    .from("bookings")
    .select(
      `
      id,
      listing_id,
      guest_id,
      check_in,
      check_out,
      guests_count,
      status,
      payment_status,
      payment_expires_at,
      paid_at,
      total_price,
      currency,
      created_at,
      listings!inner (
        id,
        host_id,
        title,
        property_type,
        city,
        country,
        listing_photos (
          storage_path,
          is_hero,
          display_order
        )
      ),
      guest:profiles!bookings_guest_id_fkey (
        id,
        full_name,
        avatar_url
      )
    `
    )
    .eq("listings.host_id", hostId)
    .order("check_in", { ascending: false });

  if (statusFilter && ["confirmed", "cancelled", "completed", "pending"].includes(statusFilter)) {
    query = query.eq("status", statusFilter);
  }

  const { data, error } = await query;

  if (error) {
    console.error("Error retrieving host reservations:", error);
    throw new BookingError("DATABASE_ERROR", "Failed to retrieve host reservations.", 500);
  }

  return ((data || []) as unknown as RawBooking[]).map((row) => {
    const listing = getSingle(row.listings);
    const guest = getSingle(row.guest);
    const photos = listing?.listing_photos || [];
    const sortedPhotos = [...photos].sort((a: RawPhoto, b: RawPhoto) => a.display_order - b.display_order);
    const heroPhoto = sortedPhotos.find((p: RawPhoto) => p.is_hero) || sortedPhotos[0];

    return {
      id: row.id,
      listingId: row.listing_id,
      guestId: row.guest_id,
      checkIn: row.check_in,
      checkOut: row.check_out,
      guestsCount: row.guests_count,
      status: row.status,
      totalPrice: Number(row.total_price),
      currency: row.currency,
      createdAt: row.created_at,
      paymentStatus: row.payment_status || "pending",
      paymentExpiresAt: row.payment_expires_at || null,
      paidAt: row.paid_at || null,
      listing: {
        id: listing?.id || row.listing_id,
        title: listing?.title || "Property",
        propertyType: listing?.property_type || "Apartment",
        city: listing?.city || "",
        country: listing?.country || "",
        heroPhotoUrl: heroPhoto?.storage_path || null,
      },
      guest: {
        id: guest?.id || row.guest_id,
        fullName: guest?.full_name || "Guest",
        avatarUrl: guest?.avatar_url || null,
      },
    };
  });
}

/**
 * Helper to transform raw joined Supabase row into strongly typed BookingSummary.
 */
function mapRawBookingToSummary(raw: unknown): BookingSummary {
  const row = raw as RawBooking;
  const listing = getSingle(row.listings);
  const photos = listing?.listing_photos || [];
  const sortedPhotos = [...photos].sort((a: RawPhoto, b: RawPhoto) => a.display_order - b.display_order);
  const heroPhoto = sortedPhotos.find((p: RawPhoto) => p.is_hero) || sortedPhotos[0];

  return {
    id: row.id,
    listingId: row.listing_id,
    guestId: row.guest_id,
    checkIn: row.check_in,
    checkOut: row.check_out,
    guestsCount: row.guests_count,
    status: row.status,
    totalPrice: Number(row.total_price),
    currency: row.currency,
    createdAt: row.created_at,
    idempotencyKey: row.idempotency_key,
    paymentStatus: row.payment_status || "pending",
    paymentIntentId: row.payment_intent_id || null,
    paymentExpiresAt: row.payment_expires_at || null,
    paidAt: row.paid_at || null,
    refundId: row.refund_id || null,
    listing: {
      id: listing?.id || row.listing_id,
      title: listing?.title || "Stay",
      subtitle: listing?.subtitle || null,
      propertyType: listing?.property_type || "Apartment",
      city: listing?.city || "",
      state: listing?.state || null,
      country: listing?.country || "",
      pricePerNight: Number(listing?.price_per_night || 0),
      heroPhotoUrl: heroPhoto?.storage_path || null,
    },
  };
}
