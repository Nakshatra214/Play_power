import { describe, it, expect } from "vitest";
import {
  calculateNights,
  validateDateRange,
  calculateBookingQuote,
} from "@/lib/booking/pricing";

describe("Stage 4 Booking Pricing & Night Calculation Engine", () => {
  describe("Nights Calculation (Hotel Check-in/Check-out semantics)", () => {
    it("calculates 1 night accurately (June 10 -> June 11)", () => {
      const nights = calculateNights("2026-06-10", "2026-06-11");
      expect(nights).toBe(1);
    });

    it("calculates 2 nights accurately (June 10 -> June 12)", () => {
      const nights = calculateNights("2026-06-10", "2026-06-12");
      expect(nights).toBe(2);
    });

    it("calculates 7 nights (1 week stay: June 10 -> June 17)", () => {
      const nights = calculateNights("2026-06-10", "2026-06-17");
      expect(nights).toBe(7);
    });

    it("calculates month boundary transitions (May 30 -> June 3 = 4 nights)", () => {
      const nights = calculateNights("2026-05-30", "2026-06-03");
      expect(nights).toBe(4);
    });

    it("calculates leap year / year-end boundaries (Dec 30 -> Jan 2 = 3 nights)", () => {
      const nights = calculateNights("2026-12-30", "2027-01-02");
      expect(nights).toBe(3);
    });

    it("rejects same-day bookings (0 nights)", () => {
      const res = validateDateRange("2026-06-10", "2026-06-10", "2026-01-01");
      expect(res.valid).toBe(false);
      expect(res.error).toContain("Check-out date must be after check-in date");
    });

    it("rejects reversed dates (check-out before check-in)", () => {
      const res = validateDateRange("2026-06-15", "2026-06-10", "2026-01-01");
      expect(res.valid).toBe(false);
      expect(res.error).toContain("Check-out date must be after check-in date");
    });

    it("rejects past check-in dates relative to reference today", () => {
      const res = validateDateRange("2026-05-01", "2026-05-05", "2026-06-01");
      expect(res.valid).toBe(false);
      expect(res.error).toContain("Check-in date cannot be in the past");
    });

    it("rejects non-existent calendar dates (e.g. Feb 30)", () => {
      const res = validateDateRange("2026-02-30", "2026-03-05", "2026-01-01");
      expect(res.valid).toBe(false);
      expect(res.error).toContain("Check-in date is not a valid calendar date");
    });
  });

  describe("Authoritative Price & Fee Calculation", () => {
    it("calculates authoritative subtotal, fees, and total", () => {
      const quote = calculateBookingQuote({
        pricePerNight: 200,
        checkIn: "2026-07-01",
        checkOut: "2026-07-06", // 5 nights
        cleaningFee: 150,
        currency: "USD",
      });

      expect(quote.nights).toBe(5);
      expect(quote.pricePerNight).toBe(200);
      expect(quote.subtotal).toBe(1000); // 200 * 5
      expect(quote.cleaningFee).toBe(150);
      expect(quote.serviceFee).toBe(140); // 14% of 1000 = 140
      expect(quote.total).toBe(1290); // 1000 + 150 + 140
      expect(quote.currency).toBe("USD");
    });

    it("uses default cleaning fee ($100) when none provided", () => {
      const quote = calculateBookingQuote({
        pricePerNight: 100,
        checkIn: "2026-08-10",
        checkOut: "2026-08-12", // 2 nights
      });

      expect(quote.nights).toBe(2);
      expect(quote.subtotal).toBe(200);
      expect(quote.cleaningFee).toBe(100);
      expect(quote.serviceFee).toBe(28); // 14% of 200 = 28
      expect(quote.total).toBe(328); // 200 + 100 + 28
    });

    it("handles decimal prices and rounds fees to 2 decimal places", () => {
      const quote = calculateBookingQuote({
        pricePerNight: 149.99,
        checkIn: "2026-09-01",
        checkOut: "2026-09-04", // 3 nights
        cleaningFee: 75.50,
      });

      expect(quote.nights).toBe(3);
      expect(quote.subtotal).toBe(449.97);
      expect(quote.cleaningFee).toBe(75.50);
      // 449.97 * 0.14 = 62.9958 -> 63.00
      expect(quote.serviceFee).toBe(63.00);
      expect(quote.total).toBe(588.47);
    });
  });
});
