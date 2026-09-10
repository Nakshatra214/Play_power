import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { GET as handleGetListingReviews, POST as handleCreateReview } from "@/app/api/listings/[id]/reviews/route";
import { GET as handleGetEligibility } from "@/app/api/listings/[id]/reviews/eligibility/route";
import { DELETE as handleDeleteReview } from "@/app/api/reviews/[id]/route";
import { supabaseAdmin } from "@/lib/supabase/server";
import {
  checkReviewEligibility,
  createVerifiedReview,
  getListingReviews,
  ReviewError,
} from "@/lib/data/reviews";

describe("Stage 6 Integration: Reviews, Verified Stay Eligibility & Rating Aggregation", () => {
  const dummyUUID = "00000000-0000-4000-8000-000000000001";
  let testListingId: string;
  let testGuestId: string;
  let otherGuestId: string;
  let completedBookingId: string;
  let pendingBookingId: string;
  let createdReviewId: string | null = null;

  beforeAll(async () => {
    // 1. Get published listing
    const { data: listings } = await supabaseAdmin
      .from("listings")
      .select("id")
      .eq("status", "published")
      .limit(1);

    if (listings && listings.length > 0) {
      testListingId = listings[0].id;
    } else {
      throw new Error("No published listing found for review tests.");
    }

    // 2. Get two test guest profiles
    const { data: profiles } = await supabaseAdmin
      .from("profiles")
      .select("id")
      .limit(2);

    if (profiles && profiles.length >= 2) {
      testGuestId = profiles[0].id;
      otherGuestId = profiles[1].id;
    } else {
      throw new Error("At least two profiles required for review tests.");
    }

    // 3. Create a completed & paid booking for testGuestId
    const { data: completedBooking, error: completedErr } = await supabaseAdmin
      .from("bookings")
      .insert({
        listing_id: testListingId,
        guest_id: testGuestId,
        check_in: "2025-01-10",
        check_out: "2025-01-15",
        guests_count: 2,
        total_price: 500,
        currency: "USD",
        status: "completed",
        payment_status: "succeeded",
      })
      .select("id")
      .single();

    if (completedErr || !completedBooking) {
      throw new Error(`Failed to create completed test booking: ${completedErr?.message}`);
    }
    completedBookingId = completedBooking.id;

    // 4. Create a pending booking for testGuestId
    const { data: pendingBooking } = await supabaseAdmin
      .from("bookings")
      .insert({
        listing_id: testListingId,
        guest_id: testGuestId,
        check_in: "2028-09-10",
        check_out: "2028-09-15",
        guests_count: 2,
        total_price: 500,
        currency: "USD",
        status: "pending",
        payment_status: "pending",
      })
      .select("id")
      .single();

    if (pendingBooking) {
      pendingBookingId = pendingBooking.id;
    }
  });

  afterAll(async () => {
    if (createdReviewId) {
      await supabaseAdmin.from("reviews").delete().eq("id", createdReviewId);
    }
    if (completedBookingId) {
      await supabaseAdmin.from("reviews").delete().eq("booking_id", completedBookingId);
      await supabaseAdmin.from("bookings").delete().eq("id", completedBookingId);
    }
    if (pendingBookingId) {
      await supabaseAdmin.from("bookings").delete().eq("id", pendingBookingId);
    }
  });

  describe("API Authentication Boundaries", () => {
    it("GET /api/listings/[id]/reviews: Allows public access to view reviews", async () => {
      const request = new Request(`http://localhost:3000/api/listings/${testListingId}/reviews`);
      const response = await handleGetListingReviews(request, {
        params: Promise.resolve({ id: testListingId }),
      });

      expect(response.status).toBe(200);
      const body = await response.json();
      expect(body.reviews).toBeDefined();
      expect(typeof body.averageRating).toBe("number");
      expect(typeof body.totalCount).toBe("number");
    });

    it("POST /api/listings/[id]/reviews: Rejects unauthenticated review creation with 401", async () => {
      const request = new Request(`http://localhost:3000/api/listings/${testListingId}/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingId: dummyUUID,
          rating: 5,
          comment: "Great stay!",
        }),
      });

      const response = await handleCreateReview(request, {
        params: Promise.resolve({ id: testListingId }),
      });

      expect(response.status).toBe(401);
    });

    it("GET /api/listings/[id]/reviews/eligibility: Gracefully returns isAuthenticated: false for unauthenticated requests", async () => {
      const request = new Request(`http://localhost:3000/api/listings/${testListingId}/reviews/eligibility`);
      const response = await handleGetEligibility(request, {
        params: Promise.resolve({ id: testListingId }),
      });

      expect(response.status).toBe(200);
      const body = await response.json();
      expect(body.isAuthenticated).toBe(false);
      expect(body.eligible).toBe(false);
    });

    it("DELETE /api/reviews/[id]: Rejects unauthenticated review deletion with 401", async () => {
      const request = new Request(`http://localhost:3000/api/reviews/${dummyUUID}`);
      const response = await handleDeleteReview(request, {
        params: Promise.resolve({ id: dummyUUID }),
      });

      expect(response.status).toBe(401);
    });
  });

  describe("Verified Stay Eligibility Rules (Domain)", () => {
    it("verifies completed paid booking is eligible for review", async () => {
      const result = await checkReviewEligibility(testGuestId, testListingId);
      expect(result.eligible).toBe(true);
      expect(result.eligibleBookingId).toBeDefined();
    });

    it("verifies user with no bookings is NOT eligible", async () => {
      const nonBookingGuestId = "00000000-0000-4000-8000-999999999999";
      const result = await checkReviewEligibility(nonBookingGuestId, testListingId);
      expect(result.eligible).toBe(false);
    });

    it("rejects review creation if booking status is pending", async () => {
      await expect(
        createVerifiedReview(testGuestId, testListingId, {
          bookingId: pendingBookingId,
          rating: 5,
          comment: "Tried to review too early",
        })
      ).rejects.toThrow(ReviewError);
    });

    it("rejects review creation if guest ID does not match booking guest", async () => {
      await expect(
        createVerifiedReview(otherGuestId, testListingId, {
          bookingId: completedBookingId,
          rating: 5,
          comment: "Impersonator review",
        })
      ).rejects.toThrow(ReviewError);
    });

    it("creates a verified review successfully and prevents duplicate review for the same stay", async () => {
      const review = await createVerifiedReview(testGuestId, testListingId, {
        bookingId: completedBookingId,
        rating: 5,
        comment: "Flawless stay! Incredible views and wonderful amenities.",
      });

      createdReviewId = review.id;
      expect(review.rating).toBe(5);
      expect(review.bookingId).toBe(completedBookingId);

      // Now completedBookingId must no longer be returned as eligible
      const eligibilityAfter = await checkReviewEligibility(testGuestId, testListingId);
      expect(eligibilityAfter.eligibleBookingId).not.toBe(completedBookingId);

      // Second attempt to review must fail
      await expect(
        createVerifiedReview(testGuestId, testListingId, {
          bookingId: completedBookingId,
          rating: 4,
          comment: "Duplicate attempt",
        })
      ).rejects.toThrow(ReviewError);
    });

    it("computes real database rating aggregate correctly after review creation", async () => {
      const summary = await getListingReviews(testListingId);
      expect(summary.totalReviews).toBeGreaterThanOrEqual(1);
      expect(summary.averageRating).toBeGreaterThanOrEqual(1);
      expect(summary.averageRating).toBeLessThanOrEqual(5);
    });
  });
});
