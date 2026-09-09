import { describe, it, expect } from "vitest";
import {
  bookingIntentSchema,
  extractGuestCount,
} from "@/lib/validation/schemas";

describe("Stage 4 Booking Zod Schema Validation", () => {
  const validUUID = "11111111-1111-4111-8111-111111111111";

  it("validates valid payload with guest counts object", () => {
    const payload = {
      listingId: validUUID,
      checkIn: "2026-07-10",
      checkOut: "2026-07-15",
      guests: {
        adults: 2,
        children: 1,
        infants: 0,
        pets: 0,
      },
    };

    const parsed = bookingIntentSchema.safeParse(payload);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(extractGuestCount(parsed.data.guests)).toBe(3);
    }
  });

  it("validates valid payload with simple integer guest count", () => {
    const payload = {
      listingId: validUUID,
      checkIn: "2026-07-10",
      checkOut: "2026-07-15",
      guests: 4,
    };

    const parsed = bookingIntentSchema.safeParse(payload);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(extractGuestCount(parsed.data.guests)).toBe(4);
    }
  });

  it("rejects check-out equal to check-in", () => {
    const payload = {
      listingId: validUUID,
      checkIn: "2026-07-10",
      checkOut: "2026-07-10",
      guests: 2,
    };

    const parsed = bookingIntentSchema.safeParse(payload);
    expect(parsed.success).toBe(false);
  });

  it("rejects check-out before check-in", () => {
    const payload = {
      listingId: validUUID,
      checkIn: "2026-07-15",
      checkOut: "2026-07-10",
      guests: 2,
    };

    const parsed = bookingIntentSchema.safeParse(payload);
    expect(parsed.success).toBe(false);
  });

  it("rejects invalid listing UUID format", () => {
    const payload = {
      listingId: "invalid-uuid-12345",
      checkIn: "2026-07-10",
      checkOut: "2026-07-15",
      guests: 2,
    };

    const parsed = bookingIntentSchema.safeParse(payload);
    expect(parsed.success).toBe(false);
  });

  it("rejects zero or negative adults in guest count object", () => {
    const payload = {
      listingId: validUUID,
      checkIn: "2026-07-10",
      checkOut: "2026-07-15",
      guests: {
        adults: 0,
        children: 1,
        infants: 0,
        pets: 0,
      },
    };

    const parsed = bookingIntentSchema.safeParse(payload);
    expect(parsed.success).toBe(false);
  });

  it("rejects zero integer guest count", () => {
    const payload = {
      listingId: validUUID,
      checkIn: "2026-07-10",
      checkOut: "2026-07-15",
      guests: 0,
    };

    const parsed = bookingIntentSchema.safeParse(payload);
    expect(parsed.success).toBe(false);
  });
});
