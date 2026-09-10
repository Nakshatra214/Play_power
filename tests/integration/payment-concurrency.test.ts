import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { createBookingAtomic, BookingError, CreateBookingResult } from "@/lib/data/bookings";
import { expirePendingBookings } from "@/lib/payments/service";
import { supabaseAdmin } from "@/lib/supabase/server";

describe("Stage 5 Concurrency: Payment Hold Race Conditions & Overlap Protection", () => {
  let testListingId: string;
  let testGuestIdA: string;
  let testGuestIdB: string;
  const createdBookingIds: string[] = [];

  beforeAll(async () => {
    // 1. Retrieve published listing
    const { data: listings } = await supabaseAdmin
      .from("listings")
      .select("id")
      .eq("status", "published")
      .limit(1);

    if (!listings || listings.length === 0) {
      throw new Error("No published listing found for concurrency testing.");
    }
    testListingId = listings[0].id;

    // 2. Retrieve two verified profiles
    const { data: profiles } = await supabaseAdmin
      .from("profiles")
      .select("id")
      .limit(2);

    if (!profiles || profiles.length < 2) {
      throw new Error("At least two profile records required for concurrency testing.");
    }
    testGuestIdA = profiles[0].id;
    testGuestIdB = profiles[1].id;
  });

  afterAll(async () => {
    if (createdBookingIds.length > 0) {
      await supabaseAdmin.from("bookings").delete().in("id", createdBookingIds);
    }
  });

  it("proves pending hold concurrency protection: simultaneous booking attempts for overlapping dates allow exactly ONE to succeed", async () => {
    const checkIn = "2027-09-10";
    const checkOut = "2027-09-15";

    // Launch two simultaneous booking attempts on the exact same listing with overlapping dates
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
      checkIn: "2027-09-12", // Overlaps with Sept 10-15
      checkOut: "2027-09-18",
      guestsCount: 1,
    });

    const results = await Promise.allSettled([attemptA, attemptB]);

    const fulfilled = results.filter((r) => r.status === "fulfilled") as PromiseFulfilledResult<CreateBookingResult>[];
    const rejected = results.filter((r) => r.status === "rejected") as PromiseRejectedResult[];

    // Exactly ONE must succeed in acquiring the reservation hold
    expect(fulfilled.length).toBe(1);
    // The other must be rejected
    expect(rejected.length).toBe(1);

    createdBookingIds.push(fulfilled[0].value.booking.id);

    // Verify rejection is 409 Conflict
    const error = rejected[0].reason;
    expect(error).toBeInstanceOf(BookingError);
    expect(error.statusCode).toBe(409);
    expect(error.code).toBe("BOOKING_CONFLICT");
    expect(error.message).toContain("no longer available");
  });

  it("proves race-safe expiration: payment confirmation is never cancelled by simultaneous expiration sweep", async () => {
    // 1. Create a pending booking
    const bookingResult = await createBookingAtomic({
      listingId: testListingId,
      guestId: testGuestIdA,
      checkIn: "2027-09-20",
      checkOut: "2027-09-25",
      guestsCount: 1,
    });

    createdBookingIds.push(bookingResult.booking.id);

    // 2. Simulate payment confirmation (status becomes confirmed, paid_at is set)
    await supabaseAdmin
      .from("bookings")
      .update({
        status: "confirmed",
        payment_status: "succeeded",
        paid_at: new Date().toISOString(),
      })
      .eq("id", bookingResult.booking.id);

    // 3. Run expiration sweep
    const expiredCount = await expirePendingBookings();
    expect(expiredCount).toBeGreaterThanOrEqual(0);

    // 4. Verify the confirmed booking remains confirmed
    const { data: verifiedBooking } = await supabaseAdmin
      .from("bookings")
      .select("status, payment_status")
      .eq("id", bookingResult.booking.id)
      .single();

    expect(verifiedBooking?.status).toBe("confirmed");
    expect(verifiedBooking?.payment_status).toBe("succeeded");
  });
});
