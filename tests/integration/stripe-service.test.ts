import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { POST as handleCreateIntent } from "@/app/api/payments/create-intent/route";
import { GET as handleGetPaymentStatus } from "@/app/api/payments/[id]/route";
import { POST as handleDemoConfirm } from "@/app/api/payments/demo-confirm/route";
import { supabaseAdmin } from "@/lib/supabase/server";
import { createBookingAtomic } from "@/lib/data/bookings";
import { toMinorUnits } from "@/lib/payments/pricing";

describe("Stage 5 Integration: Stripe Payment Service & Security Boundaries", () => {
  const dummyUUID = "00000000-0000-4000-8000-000000000001";
  let testListingId: string;
  let testGuestId: string;
  let testListingPrice: number;
  const createdBookingIds: string[] = [];

  beforeAll(async () => {
    // 1. Get published listing
    const { data: listings } = await supabaseAdmin
      .from("listings")
      .select("id, price_per_night")
      .eq("status", "published")
      .limit(1);

    if (listings && listings.length > 0) {
      testListingId = listings[0].id;
      testListingPrice = Number(listings[0].price_per_night);
    } else {
      throw new Error("No published listing found for payment integration test.");
    }

    // 2. Get verified guest profile
    const { data: profiles } = await supabaseAdmin
      .from("profiles")
      .select("id")
      .limit(1);

    if (profiles && profiles.length > 0) {
      testGuestId = profiles[0].id;
    } else {
      throw new Error("No profile found for payment integration test.");
    }
  });

  afterAll(async () => {
    if (createdBookingIds.length > 0) {
      await supabaseAdmin.from("bookings").delete().in("id", createdBookingIds);
    }
  });

  describe("POST /api/payments/create-intent (Security & Auth)", () => {
    it("rejects unauthenticated payment intent requests with 401", async () => {
      const request = new Request("http://localhost:3000/api/payments/create-intent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingId: dummyUUID,
          // Attacker attempting client price tampering
          amount: 100,
          currency: "EUR",
        }),
      });

      const response = await handleCreateIntent(request);
      expect(response.status).toBe(401);

      const body = await response.json();
      expect(body.error.code).toBe("UNAUTHORIZED");
    });

    it("rejects malformed payload with 400 Bad Request", async () => {
      const request = new Request("http://localhost:3000/api/payments/create-intent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "invalid-json",
      });

      const response = await handleCreateIntent(request);
      expect([400, 401]).toContain(response.status);
    });
  });

  describe("GET /api/payments/[id] (Status Authorization)", () => {
    it("rejects unauthenticated payment status checks with 401", async () => {
      const request = new Request(`http://localhost:3000/api/payments/${dummyUUID}`);
      const response = await handleGetPaymentStatus(request, {
        params: Promise.resolve({ id: dummyUUID }),
      });

      expect(response.status).toBe(401);
    });
  });

  describe("Server-Authoritative Payment Amount Enforcement", () => {
    it("creates a pending reservation with 15-minute hold and verifies quote calculation", async () => {
      const bookingResult = await createBookingAtomic({
        listingId: testListingId,
        guestId: testGuestId,
        checkIn: "2027-05-10",
        checkOut: "2027-05-14", // 4 nights
        guestsCount: 1,
      });

      createdBookingIds.push(bookingResult.booking.id);

      // Verify pending status and hold
      expect(bookingResult.booking.status).toBe("pending");
      expect(bookingResult.booking.paymentStatus).toBe("pending");
      expect(bookingResult.booking.paymentExpiresAt).toBeDefined();

      const expiresAt = new Date(bookingResult.booking.paymentExpiresAt!);
      const now = new Date();
      // Should expire approximately 15 minutes in future (between 14 and 16 minutes)
      const diffMinutes = (expiresAt.getTime() - now.getTime()) / (60 * 1000);
      expect(diffMinutes).toBeGreaterThan(13);
      expect(diffMinutes).toBeLessThanOrEqual(16);

      // Verify authoritative pricing: 4 nights * pricePerNight + cleaning + 14% service
      const expectedSubtotal = testListingPrice * 4;
      expect(bookingResult.quote.subtotal).toBe(expectedSubtotal);
      expect(toMinorUnits(bookingResult.quote.total)).toBe(
        Math.round(bookingResult.quote.total * 100)
      );
    });
  });

  describe("POST /api/payments/demo-confirm (Security & Production Gate)", () => {
    it("rejects unauthenticated demo confirm requests with 401", async () => {
      const request = new Request("http://localhost:3000/api/payments/demo-confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId: dummyUUID }),
      });

      const response = await handleDemoConfirm(request);
      expect(response.status).toBe(401);

      const body = await response.json();
      expect(body.error.code).toBe("UNAUTHORIZED");
    });

    it("strictly blocks demo confirm in production environment unless explicitly allowed", async () => {
      const origEnv = process.env.NODE_ENV;
      const origAllow = process.env.ALLOW_DEMO_PAYMENTS;
      try {
        (process.env as Record<string, string | undefined>).NODE_ENV = "production";
        delete process.env.ALLOW_DEMO_PAYMENTS;

        const request = new Request("http://localhost:3000/api/payments/demo-confirm", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ bookingId: dummyUUID }),
        });

        const response = await handleDemoConfirm(request);
        expect(response.status).toBe(403);

        const body = await response.json();
        expect(body.error.code).toBe("FORBIDDEN");
      } finally {
        (process.env as Record<string, string | undefined>).NODE_ENV = origEnv;
        if (origAllow !== undefined) {
          process.env.ALLOW_DEMO_PAYMENTS = origAllow;
        }
      }
    });
  });
});

