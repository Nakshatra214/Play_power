import { describe, it, expect } from "vitest";
import { toMinorUnits, fromMinorUnits } from "@/lib/payments/pricing";
import { calculateBookingQuote } from "@/lib/booking/pricing";

describe("Stage 5 Unit: Payment Pricing & Monetary Minor Units", () => {
  it("accurately converts dollars to integer cents without floating point drift", () => {
    expect(toMinorUnits(10.0)).toBe(1000);
    expect(toMinorUnits(99.99)).toBe(9999);
    expect(toMinorUnits(0.01)).toBe(1);
    expect(toMinorUnits(1234.56)).toBe(123456);
    expect(toMinorUnits(650)).toBe(65000);
  });

  it("accurately converts minor units back to decimal numbers", () => {
    expect(fromMinorUnits(1000)).toBe(10.0);
    expect(fromMinorUnits(9999)).toBe(99.99);
    expect(fromMinorUnits(1)).toBe(0.01);
    expect(fromMinorUnits(123456)).toBe(1234.56);
  });

  it("strictly rejects negative, zero, NaN, or non-finite monetary values", () => {
    expect(() => toMinorUnits(0)).toThrow(/greater than zero/i);
    expect(() => toMinorUnits(-50)).toThrow(/greater than zero/i);
    expect(() => toMinorUnits(NaN)).toThrow(/Invalid monetary amount/i);
    expect(() => toMinorUnits(Infinity)).toThrow(/Invalid monetary amount/i);
  });

  it("integrates canonical quote calculation with minor units conversion", () => {
    const quote = calculateBookingQuote({
      pricePerNight: 250,
      checkIn: "2026-10-01",
      checkOut: "2026-10-05", // 4 nights
      cleaningFee: 150,
      currency: "USD",
    });

    expect(quote.nights).toBe(4);
    expect(quote.subtotal).toBe(1000);
    expect(quote.cleaningFee).toBe(150);
    expect(quote.serviceFee).toBe(140); // 14% of 1000
    expect(quote.total).toBe(1290);

    // Minor units for Stripe PaymentIntent
    const minorUnits = toMinorUnits(quote.total);
    expect(minorUnits).toBe(129000);
    expect(Number.isInteger(minorUnits)).toBe(true);
  });
});
