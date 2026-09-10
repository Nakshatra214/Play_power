import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { cancelBooking, BookingError } from "@/lib/data/bookings";
import { supabaseAdmin } from "@/lib/supabase/server";
import { createBookingAtomic } from "@/lib/data/bookings";

describe("Stage 5 Integration: Cancellation & Stripe Refund Flow", () => {
  let testListingId: string;
  let testGuestIdA: string;
  const createdBookingIds: string[] = [];

  beforeAll(async () => {
    // Retrieve published listing
    const { data: listings } = await supabaseAdmin
      .from("listings")
      .select("id")
      .eq("status", "published")
      .limit(1);

    if (!listings || listings.length === 0) {
      throw new Error("No published listing found for refund tests.");
    }
    testListingId = listings[0].id;

    // Retrieve a verified guest
    const { data: profiles } = await supabaseAdmin
      .from("profiles")
      .select("id")
      .limit(1);

    if (!profiles || profiles.length < 1) {
      throw new Error("At least one profile required for refund tests.");
    }
    testGuestIdA = profiles[0].id;
  });

  afterAll(async () => {
    if (createdBookingIds.length > 0) {
      await supabaseAdmin.from("bookings").delete().in("id", createdBookingIds);
    }
  });

  it("updates paid booking to cancelled and payment_status to refunded upon guest cancellation", async () => {
    const bookingResult = await createBookingAtomic({
      listingId: testListingId,
      guestId: testGuestIdA,
      checkIn: "2027-08-10",
      checkOut: "2027-08-15",
      guestsCount: 1,
    });

    createdBookingIds.push(bookingResult.booking.id);

    // Simulate verified payment completion
    await supabaseAdmin
      .from("bookings")
      .update({
        status: "confirmed",
        payment_status: "succeeded",
        paid_at: new Date().toISOString(),
      })
      .eq("id", bookingResult.booking.id);

    // Guest A cancels their paid booking
    const cancelled = await cancelBooking(bookingResult.booking.id, testGuestIdA);

    expect(cancelled.status).toBe("cancelled");
    expect(cancelled.paymentStatus).toBe("refunded");

    // Verify database record
    const { data: dbBooking } = await supabaseAdmin
      .from("bookings")
      .select("status, payment_status, cancelled_at")
      .eq("id", bookingResult.booking.id)
      .single();

    expect(dbBooking?.status).toBe("cancelled");
    expect(dbBooking?.payment_status).toBe("refunded");
    expect(dbBooking?.cancelled_at).toBeDefined();
  });

  it("strictly rejects cancellation attempts from unauthorized users (403 Forbidden)", async () => {
    const bookingResult = await createBookingAtomic({
      listingId: testListingId,
      guestId: testGuestIdA,
      checkIn: "2027-08-20",
      checkOut: "2027-08-25",
      guestsCount: 1,
    });

    createdBookingIds.push(bookingResult.booking.id);

    // Unauthorized user attempts to cancel Guest A's booking
    const unauthorizedUserId = "00000000-0000-0000-0000-ffffffffffff";
    await expect(cancelBooking(bookingResult.booking.id, unauthorizedUserId)).rejects.toThrow(
      BookingError
    );

    try {
      await cancelBooking(bookingResult.booking.id, unauthorizedUserId);
    } catch (err: unknown) {
      if (err instanceof BookingError) {
        expect(err.statusCode).toBe(403);
        expect(err.code).toBe("FORBIDDEN");
      }
    }
  });

  it("rejects duplicate cancellation requests with 422/409", async () => {
    const bookingResult = await createBookingAtomic({
      listingId: testListingId,
      guestId: testGuestIdA,
      checkIn: "2027-08-26",
      checkOut: "2027-08-30",
      guestsCount: 1,
    });

    createdBookingIds.push(bookingResult.booking.id);

    // First cancel
    await cancelBooking(bookingResult.booking.id, testGuestIdA);

    // Second cancel attempt
    await expect(cancelBooking(bookingResult.booking.id, testGuestIdA)).rejects.toThrow(
      BookingError
    );

    try {
      await cancelBooking(bookingResult.booking.id, testGuestIdA);
    } catch (err: unknown) {
      if (err instanceof BookingError) {
        expect([409, 422]).toContain(err.statusCode);
      }
    }
  });
});
