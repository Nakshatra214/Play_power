import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { POST as handleStripeWebhook } from "@/app/api/webhooks/stripe/route";
import { processStripeWebhookEvent } from "@/lib/payments/service";
import { supabaseAdmin } from "@/lib/supabase/server";
import { createBookingAtomic } from "@/lib/data/bookings";
import { toMinorUnits } from "@/lib/payments/pricing";
import Stripe from "stripe";

describe("Stage 5 Integration: Stripe Webhooks, Cryptographic Verification & Deduplication", () => {
  const testSecret = "whsec_test_secret_for_automated_testing_12345";
  let testListingId: string;
  let testGuestId: string;
  let testBookingId: string;
  let testBookingTotal: number;
  let stripeMockClient: Stripe;
  const createdBookingIds: string[] = [];

  beforeAll(async () => {
    // Configure webhook secret and test key for testing
    process.env.STRIPE_WEBHOOK_SECRET = testSecret;
    process.env.STRIPE_SECRET_KEY = "sk_test_placeholder_secret_key_12345";

    // Retrieve published listing
    const { data: listings } = await supabaseAdmin
      .from("listings")
      .select("id")
      .eq("status", "published")
      .limit(1);

    if (!listings || listings.length === 0) {
      throw new Error("No published listing found for webhook tests.");
    }
    testListingId = listings[0].id;

    // Retrieve verified guest
    const { data: profiles } = await supabaseAdmin
      .from("profiles")
      .select("id")
      .limit(1);

    if (!profiles || profiles.length === 0) {
      throw new Error("No profile found for webhook tests.");
    }
    testGuestId = profiles[0].id;

    // Create a pending booking to use for webhook tests
    const bookingResult = await createBookingAtomic({
      listingId: testListingId,
      guestId: testGuestId,
      checkIn: "2027-06-01",
      checkOut: "2027-06-05", // 4 nights
      guestsCount: 1,
    });

    testBookingId = bookingResult.booking.id;
    testBookingTotal = bookingResult.booking.totalPrice;
    createdBookingIds.push(testBookingId);

    stripeMockClient = new Stripe("sk_test_placeholder");
  });

  afterAll(async () => {
    if (createdBookingIds.length > 0) {
      await supabaseAdmin.from("bookings").delete().in("id", createdBookingIds);
    }
    // Clean up test webhook events
    await supabaseAdmin
      .from("stripe_webhook_events")
      .delete()
      .like("stripe_event_id", "evt_test_%");
  });

  describe("Cryptographic Signature Verification", () => {
    it("rejects webhook request with missing stripe-signature header (400 Bad Request)", async () => {
      const request = new Request("http://localhost:3000/api/webhooks/stripe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: "evt_fake", type: "payment_intent.succeeded" }),
      });

      const response = await handleStripeWebhook(request);
      expect(response.status).toBe(400);

      const body = await response.json();
      expect(body.error).toContain("Missing stripe-signature");
    });

    it("rejects webhook request with forged/invalid signature (400 Bad Request)", async () => {
      const payload = JSON.stringify({ id: "evt_forged", type: "payment_intent.succeeded" });
      const request = new Request("http://localhost:3000/api/webhooks/stripe", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "stripe-signature": "t=1700000000,v1=forged_invalid_signature_hash",
        },
        body: payload,
      });

      const response = await handleStripeWebhook(request);
      expect(response.status).toBe(400);

      const body = await response.json();
      expect(body.error).toContain("Signature Verification Failed");
    });
  });

  describe("payment_intent.succeeded & Event Deduplication", () => {
    it("processes verified payment_intent.succeeded, confirms booking, and marks payment succeeded", async () => {
      const eventId = `evt_test_${Date.now()}_success`;
      const paymentIntentId = `pi_test_${Date.now()}`;
      const minorUnits = toMinorUnits(testBookingTotal);

      // Attach payment_intent_id to booking
      await supabaseAdmin
        .from("bookings")
        .update({ payment_intent_id: paymentIntentId })
        .eq("id", testBookingId);

      const payloadObj = {
        id: eventId,
        object: "event",
        type: "payment_intent.succeeded",
        data: {
          object: {
            id: paymentIntentId,
            object: "payment_intent",
            amount: minorUnits,
            currency: "usd",
            status: "succeeded",
            metadata: {
              bookingId: testBookingId,
              guestId: testGuestId,
            },
          },
        },
      };

      const payloadStr = JSON.stringify(payloadObj);
      const signature = stripeMockClient.webhooks.generateTestHeaderString({
        payload: payloadStr,
        secret: testSecret,
      });

      const result = await processStripeWebhookEvent(payloadStr, signature);
      expect(result.success).toBe(true);
      expect(result.eventType).toBe("payment_intent.succeeded");

      // Verify authoritative booking state in database
      const { data: updatedBooking } = await supabaseAdmin
        .from("bookings")
        .select("status, payment_status, paid_at, payment_intent_id")
        .eq("id", testBookingId)
        .single();

      expect(updatedBooking?.status).toBe("confirmed");
      expect(updatedBooking?.payment_status).toBe("succeeded");
      expect(updatedBooking?.paid_at).toBeDefined();
      expect(updatedBooking?.payment_intent_id).toBe(paymentIntentId);
    });

    it("proves webhook idempotency: exact same Stripe event delivered twice produces no duplicate side effects", async () => {
      const eventId = `evt_test_${Date.now()}_idempotent`;
      const paymentIntentId = `pi_test_${Date.now()}_idemp`;
      const minorUnits = toMinorUnits(testBookingTotal);

      const payloadObj = {
        id: eventId,
        object: "event",
        type: "payment_intent.succeeded",
        data: {
          object: {
            id: paymentIntentId,
            object: "payment_intent",
            amount: minorUnits,
            currency: "usd",
            status: "succeeded",
            metadata: {
              bookingId: testBookingId,
            },
          },
        },
      };

      const payloadStr = JSON.stringify(payloadObj);
      const signature = stripeMockClient.webhooks.generateTestHeaderString({
        payload: payloadStr,
        secret: testSecret,
      });

      // First delivery: processes event
      const firstResult = await processStripeWebhookEvent(payloadStr, signature);
      expect(firstResult.success).toBe(true);
      expect(firstResult.isDuplicate).toBeFalsy();

      // Second delivery: detected as duplicate
      const secondResult = await processStripeWebhookEvent(payloadStr, signature);
      expect(secondResult.success).toBe(true);
      expect(secondResult.isDuplicate).toBe(true);
    });
  });

  describe("payment_intent.payment_failed", () => {
    it("handles payment_intent.payment_failed, sets payment_status = failed, and records failure reason", async () => {
      const eventId = `evt_test_${Date.now()}_failed`;
      const paymentIntentId = `pi_test_${Date.now()}_fail`;

      // Create another test booking for failure test
      const failedBooking = await createBookingAtomic({
        listingId: testListingId,
        guestId: testGuestId,
        checkIn: "2027-07-01",
        checkOut: "2027-07-04",
        guestsCount: 1,
      });
      createdBookingIds.push(failedBooking.booking.id);

      await supabaseAdmin
        .from("bookings")
        .update({ payment_intent_id: paymentIntentId })
        .eq("id", failedBooking.booking.id);

      const payloadObj = {
        id: eventId,
        object: "event",
        type: "payment_intent.payment_failed",
        data: {
          object: {
            id: paymentIntentId,
            object: "payment_intent",
            metadata: {
              bookingId: failedBooking.booking.id,
            },
            last_payment_error: {
              message: "Your card was declined. Insufficient funds.",
            },
          },
        },
      };

      const payloadStr = JSON.stringify(payloadObj);
      const signature = stripeMockClient.webhooks.generateTestHeaderString({
        payload: payloadStr,
        secret: testSecret,
      });

      const result = await processStripeWebhookEvent(payloadStr, signature);
      expect(result.success).toBe(true);

      const { data: updatedBooking } = await supabaseAdmin
        .from("bookings")
        .select("payment_status, payment_failure_reason")
        .eq("id", failedBooking.booking.id)
        .single();

      expect(updatedBooking?.payment_status).toBe("failed");
      expect(updatedBooking?.payment_failure_reason).toContain("Insufficient funds");
    });
  });
});
