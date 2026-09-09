import { describe, it, expect, afterAll, beforeAll } from "vitest";
import { createBookingAtomic, BookingError, CreateBookingResult } from "@/lib/data/bookings";
import { supabaseAdmin } from "@/lib/supabase/server";

describe("Stage 4 Mandatory Concurrency & Idempotency Integration Tests", () => {
  let testListingId: string;
  let testGuestIdA: string;
  let testGuestIdB: string;
  const createdBookingIds: string[] = [];

  beforeAll(async () => {
    // 1. Find a published listing
    const { data: listings } = await supabaseAdmin
      .from("listings")
      .select("id, host_id")
      .eq("status", "published")
      .limit(1);

    if (listings && listings.length > 0) {
      testListingId = listings[0].id;
    } else {
      throw new Error("No published listing found in database for concurrency test.");
    }

    // 2. Retrieve two verified profiles from the database
    const { data: profiles } = await supabaseAdmin
      .from("profiles")
      .select("id")
      .limit(2);

    if (profiles && profiles.length >= 2) {
      testGuestIdA = profiles[0].id;
      testGuestIdB = profiles[1].id;
    } else {
      throw new Error("At least two profile records required in database for concurrency testing.");
    }
  });

  afterAll(async () => {
    // Clean up created test bookings
    if (createdBookingIds.length > 0) {
      await supabaseAdmin.from("bookings").delete().in("id", createdBookingIds);
    }
  });

  it("proves PostgreSQL concurrency protection: simultaneous overlapping bookings allow exactly ONE to succeed", async () => {
    const checkIn = "2027-01-10";
    const checkOut = "2027-01-15";

    // Launch 2 simultaneous booking attempts for overlapping dates
    const attemptA = createBookingAtomic({
      listingId: testListingId,
      guestId: testGuestIdA,
      checkIn,
      checkOut,
      guestsCount: 1,
    });

    const attemptB = createBookingAtomic({
      listingId: testListingId,
      guestId: testGuestIdB,
      checkIn: "2027-01-12", // Overlaps with Jan 10-15
      checkOut: "2027-01-18",
      guestsCount: 1,
    });

    const results = await Promise.allSettled([attemptA, attemptB]);

    const fulfilled = results.filter((r) => r.status === "fulfilled") as PromiseFulfilledResult<CreateBookingResult>[];
    const rejected = results.filter((r) => r.status === "rejected") as PromiseRejectedResult[];

    // Exactly ONE must succeed
    expect(fulfilled.length).toBe(1);
    // The other must be rejected
    expect(rejected.length).toBe(1);

    // Track the successful booking for cleanup
    createdBookingIds.push(fulfilled[0].value.booking.id);

    // Verify the failure is a 409 Conflict
    const error = rejected[0].reason;
    expect(error).toBeInstanceOf(BookingError);
    expect(error.statusCode).toBe(409);
    expect(error.code).toBe("BOOKING_CONFLICT");
    expect(error.message).toContain("no longer available");
  });

  it("proves adjacent non-overlapping bookings both succeed ([Jan 20-25) and [Jan 25-30))", async () => {
    // Half-open interval semantics [check_in, check_out)
    const booking1 = await createBookingAtomic({
      listingId: testListingId,
      guestId: testGuestIdA,
      checkIn: "2027-01-20",
      checkOut: "2027-01-25",
      guestsCount: 1,
    });
    createdBookingIds.push(booking1.booking.id);

    // Adjacent stay starting exactly on Jan 25 checkout date
    const booking2 = await createBookingAtomic({
      listingId: testListingId,
      guestId: testGuestIdB,
      checkIn: "2027-01-25",
      checkOut: "2027-01-30",
      guestsCount: 1,
    });
    createdBookingIds.push(booking2.booking.id);

    expect(booking1.booking.id).toBeDefined();
    expect(booking2.booking.id).toBeDefined();
    expect(booking1.booking.id).not.toBe(booking2.booking.id);
  });

  it("proves database-backed idempotency: identical retry returns identical booking without duplicate insert", async () => {
    const idempotencyKey = `idemp-test-${Date.now()}`;
    const checkIn = "2027-02-01";
    const checkOut = "2027-02-05";

    // First attempt
    const firstCall = await createBookingAtomic({
      listingId: testListingId,
      guestId: testGuestIdA,
      checkIn,
      checkOut,
      guestsCount: 2,
      idempotencyKey,
    });

    createdBookingIds.push(firstCall.booking.id);
    expect(firstCall.isDuplicate).toBe(false);
    expect(firstCall.booking.id).toBeDefined();

    // Second attempt (retry with identical idempotency key)
    const secondCall = await createBookingAtomic({
      listingId: testListingId,
      guestId: testGuestIdA,
      checkIn,
      checkOut,
      guestsCount: 2,
      idempotencyKey,
    });

    expect(secondCall.isDuplicate).toBe(true);
    expect(secondCall.booking.id).toBe(firstCall.booking.id);
    expect(secondCall.booking.totalPrice).toBe(firstCall.booking.totalPrice);

    // Verify in database: exactly ONE record exists for this guest & idempotency key
    const { data: dbRecords } = await supabaseAdmin
      .from("bookings")
      .select("id")
      .eq("guest_id", testGuestIdA)
      .eq("idempotency_key", idempotencyKey);

    expect(dbRecords?.length).toBe(1);
  });
});
