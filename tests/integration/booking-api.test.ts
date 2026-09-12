import { describe, it, expect } from "vitest";
import { POST as handleBookingCreation, GET as handleGetBookings } from "@/app/api/bookings/route";
import { POST as handleBookingQuote } from "@/app/api/bookings/quote/route";
import { GET as handleListingAvailability } from "@/app/api/listings/[id]/availability/route";
import { GET as handleGetBookingDetail } from "@/app/api/bookings/[id]/route";
import { POST as handleCancelBooking } from "@/app/api/bookings/[id]/cancel/route";
import { GET as handleGetHostReservations } from "@/app/api/host/reservations/route";
import { supabaseAdmin } from "@/lib/supabase/server";

describe("Stage 4 Security & Integration: Booking Engine API Boundaries", () => {
  const dummyUUID = "00000000-0000-4000-8000-000000000001";

  describe("POST /api/bookings (Creation Security)", () => {
    it("rejects unauthenticated booking requests with 401", async () => {
      const request = new Request("http://localhost:3000/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          listingId: dummyUUID,
          checkIn: "2026-10-01",
          checkOut: "2026-10-05",
          guests: 2,
          // Attacker attempting client-side price & role tampering
          totalPrice: 1,
          guest_id: "fake-attacker-id",
          status: "confirmed",
        }),
      });

      const response = await handleBookingCreation(request);
      expect(response.status).toBe(401);

      const body = await response.json();
      expect(body.error).toBeDefined();
      expect(body.error.code).toBe("UNAUTHORIZED");
    });

    it("rejects malformed JSON payload with 400 Bad Request", async () => {
      const request = new Request("http://localhost:3000/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{ not valid json ...",
      });

      const response = await handleBookingCreation(request);
      expect([400, 401]).toContain(response.status);
    });
  });

  describe("POST /api/bookings/quote (Authoritative Price & Availability)", () => {
    it("returns 404 for nonexistent listing", async () => {
      const request = new Request("http://localhost:3000/api/bookings/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          listingId: "99999999-9999-4999-8999-999999999999",
          checkIn: "2026-10-01",
          checkOut: "2026-10-05",
          guests: 2,
        }),
      });

      const response = await handleBookingQuote(request);
      expect(response.status).toBe(404);

      const body = await response.json();
      expect(body.error.code).toBe("LISTING_NOT_FOUND");
    }, 15000);

    it("calculates authoritative quote for live published listing", async () => {
      // Find a published listing in DB
      const { data: listings } = await supabaseAdmin
        .from("listings")
        .select("id, price_per_night, guests")
        .eq("status", "published")
        .limit(1);

      if (!listings || listings.length === 0) {
        console.warn("No published listings found for quote test. Skipping live DB assertion.");
        return;
      }

      const listing = listings[0];
      const request = new Request("http://localhost:3000/api/bookings/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          listingId: listing.id,
          checkIn: "2026-11-01",
          checkOut: "2026-11-04", // 3 nights
          guests: 1,
        }),
      });

      const response = await handleBookingQuote(request);
      expect(response.status).toBe(200);

      const body = await response.json();
      expect(body.available).toBeDefined();
      expect(body.quote).toBeDefined();
      expect(body.quote.nights).toBe(3);
      expect(body.quote.pricePerNight).toBe(Number(listing.price_per_night));
      expect(body.quote.subtotal).toBe(Number(listing.price_per_night) * 3);
      expect(body.quote.total).toBeGreaterThan(body.quote.subtotal);
    });

    it("rejects quote when requested guest count exceeds listing capacity", async () => {
      const { data: listings } = await supabaseAdmin
        .from("listings")
        .select("id, guests")
        .eq("status", "published")
        .limit(1);

      if (!listings || listings.length === 0) return;

      const listing = listings[0];
      const request = new Request("http://localhost:3000/api/bookings/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          listingId: listing.id,
          checkIn: "2026-11-10",
          checkOut: "2026-11-15",
          guests: listing.guests + 10, // Exceeds capacity
        }),
      });

      const response = await handleBookingQuote(request);
      expect(response.status).toBe(422);

      const body = await response.json();
      expect(body.error.code).toBe("GUEST_LIMIT_EXCEEDED");
    });
  });

  describe("GET /api/listings/[id]/availability", () => {
    it("returns availability intervals for published listing without leaking guest PII", async () => {
      const { data: listings } = await supabaseAdmin
        .from("listings")
        .select("id")
        .eq("status", "published")
        .limit(1);

      if (!listings || listings.length === 0) return;

      const listing = listings[0];
      const request = new Request(`http://localhost:3000/api/listings/${listing.id}/availability`);
      const response = await handleListingAvailability(request, {
        params: Promise.resolve({ id: listing.id }),
      });

      expect(response.status).toBe(200);
      const body = await response.json();
      expect(body.listingId).toBe(listing.id);
      expect(Array.isArray(body.unavailableRanges)).toBe(true);

      // Verify no guest information leaked in ranges
      for (const range of body.unavailableRanges) {
        expect(range.checkIn).toBeDefined();
        expect(range.checkOut).toBeDefined();
        expect(range.guestId).toBeUndefined();
        expect(range.guest_id).toBeUndefined();
        expect(range.totalPrice).toBeUndefined();
      }
    });

    it("returns 404 for nonexistent listing availability", async () => {
      const request = new Request(`http://localhost:3000/api/listings/${dummyUUID}/availability`);
      const response = await handleListingAvailability(request, {
        params: Promise.resolve({ id: dummyUUID }),
      });

      expect(response.status).toBe(404);
    });
  });

  describe("Protected Endpoints Authorization (Guest & Host)", () => {
    it("GET /api/bookings: Rejects unauthenticated access with 401", async () => {
      const request = new Request("http://localhost:3000/api/bookings");
      const response = await handleGetBookings(request);
      expect(response.status).toBe(401);
    });

    it("GET /api/bookings/[id]: Rejects unauthenticated access with 401", async () => {
      const request = new Request(`http://localhost:3000/api/bookings/${dummyUUID}`);
      const response = await handleGetBookingDetail(request, {
        params: Promise.resolve({ id: dummyUUID }),
      });
      expect(response.status).toBe(401);
    });

    it("POST /api/bookings/[id]/cancel: Rejects unauthenticated cancellation with 401", async () => {
      const request = new Request(`http://localhost:3000/api/bookings/${dummyUUID}/cancel`, {
        method: "POST",
      });
      const response = await handleCancelBooking(request, {
        params: Promise.resolve({ id: dummyUUID }),
      });
      expect(response.status).toBe(401);
    });

    it("GET /api/host/reservations: Rejects unauthenticated request with 401", async () => {
      const request = new Request("http://localhost:3000/api/host/reservations");
      const response = await handleGetHostReservations(request);
      expect(response.status).toBe(401);
    });
  });
});
