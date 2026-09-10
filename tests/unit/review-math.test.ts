import { describe, it, expect } from "vitest";
import { createReviewSchema } from "@/lib/validation/schemas";

describe("Stage 6 Unit Tests: Review Validation & Rating Aggregation", () => {
  const validUUID = "11111111-1111-4111-8111-111111111111";

  describe("createReviewSchema", () => {
    it("accepts valid review with rating 5 and comment", () => {
      const payload = {
        bookingId: validUUID,
        rating: 5,
        comment: "Outstanding place! Clean, beautiful views, and great host.",
      };

      const result = createReviewSchema.safeParse(payload);
      expect(result.success).toBe(true);
    });

    it("accepts valid integer ratings 1 through 5", () => {
      for (let r = 1; r <= 5; r++) {
        const payload = {
          bookingId: validUUID,
          rating: r,
          comment: "Decent stay.",
        };
        const result = createReviewSchema.safeParse(payload);
        expect(result.success).toBe(true);
      }
    });

    it("rejects decimal/float ratings (e.g. 4.5)", () => {
      const payload = {
        bookingId: validUUID,
        rating: 4.5,
        comment: "Almost perfect.",
      };

      const result = createReviewSchema.safeParse(payload);
      expect(result.success).toBe(false);
    });

    it("rejects rating below 1 (0 or negative)", () => {
      expect(
        createReviewSchema.safeParse({ bookingId: validUUID, rating: 0, comment: "Bad" }).success
      ).toBe(false);
      expect(
        createReviewSchema.safeParse({ bookingId: validUUID, rating: -1, comment: "Terrible" }).success
      ).toBe(false);
    });

    it("rejects rating greater than 5", () => {
      expect(
        createReviewSchema.safeParse({ bookingId: validUUID, rating: 6, comment: "Overrated" }).success
      ).toBe(false);
    });

    it("rejects non-integer/string rating injection", () => {
      expect(
        createReviewSchema.safeParse({ bookingId: validUUID, rating: "5", comment: "Good" }).success
      ).toBe(false);
      expect(
        createReviewSchema.safeParse({ bookingId: validUUID, rating: NaN, comment: "Good" }).success
      ).toBe(false);
    });

    it("rejects review with comment exceeding 2000 characters", () => {
      const payload = {
        bookingId: validUUID,
        rating: 5,
        comment: "x".repeat(2001),
      };

      const result = createReviewSchema.safeParse(payload);
      expect(result.success).toBe(false);
    });

    it("rejects review with invalid UUID bookingId", () => {
      const payload = {
        bookingId: "invalid-booking-id",
        rating: 4,
        comment: "Nice place",
      };

      const result = createReviewSchema.safeParse(payload);
      expect(result.success).toBe(false);
    });
  });

  describe("Rating Aggregation Math", () => {
    function computeAverageRating(ratings: number[]): { average: number; count: number } {
      if (ratings.length === 0) return { average: 0, count: 0 };
      const sum = ratings.reduce((acc, r) => acc + r, 0);
      const avg = Number((sum / ratings.length).toFixed(2));
      return { average: avg, count: ratings.length };
    }

    it("computes 0 average for empty reviews list", () => {
      const result = computeAverageRating([]);
      expect(result.average).toBe(0);
      expect(result.count).toBe(0);
    });

    it("computes accurate single review score", () => {
      const result = computeAverageRating([5]);
      expect(result.average).toBe(5);
      expect(result.count).toBe(1);
    });

    it("computes accurate multiple reviews average rounded to 2 decimal places", () => {
      // 5 + 4 + 4 = 13 / 3 = 4.3333... -> 4.33
      const result = computeAverageRating([5, 4, 4]);
      expect(result.average).toBe(4.33);
      expect(result.count).toBe(3);
    });

    it("handles all 5-star ratings perfectly", () => {
      const result = computeAverageRating([5, 5, 5, 5, 5]);
      expect(result.average).toBe(5);
      expect(result.count).toBe(5);
    });
  });
});
