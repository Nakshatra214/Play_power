import { describe, it, expect, vi } from "vitest";
import { loginSchema, signupSchema, bookingIntentSchema, formatZodError } from "@/lib/validation/schemas";
import { AuthError, assertOwnership } from "@/lib/auth/server";

// Mock Supabase Server Client & Admin for Auth Unit Tests
vi.mock("@/lib/supabase/server-client", () => ({
  createClient: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  supabaseAdmin: {
    from: vi.fn(),
  },
}));

describe("Stage 1 Security: Zod Validation Schemas", () => {
  it("validates login credentials correctly", () => {
    // Valid input
    const valid = loginSchema.safeParse({
      email: "guest@example.com",
      password: "securePassword123!",
    });
    expect(valid.success).toBe(true);

    // Invalid email
    const badEmail = loginSchema.safeParse({
      email: "not-an-email",
      password: "securePassword123!",
    });
    expect(badEmail.success).toBe(false);

    // Short password (< 8 chars)
    const shortPassword = loginSchema.safeParse({
      email: "guest@example.com",
      password: "short",
    });
    expect(shortPassword.success).toBe(false);
  });

  it("validates signup inputs with length constraints", () => {
    // Valid input
    const valid = signupSchema.safeParse({
      fullName: "Jane Doe",
      email: "jane@example.com",
      password: "securePassword123!",
    });
    expect(valid.success).toBe(true);

    // Short full name
    const shortName = signupSchema.safeParse({
      fullName: "J",
      email: "jane@example.com",
      password: "securePassword123!",
    });
    expect(shortName.success).toBe(false);
  });

  it("validates booking intent schema and rejects invalid dates & IDs", () => {
    // Valid booking intent
    const valid = bookingIntentSchema.safeParse({
      listingId: "b0000000-0000-0000-0000-000000000001",
      checkIn: "2026-10-01",
      checkOut: "2026-10-05",
      guests: { adults: 2, children: 1, infants: 0, pets: 0 },
    });
    expect(valid.success).toBe(true);

    // Invalid listing UUID
    const badUuid = bookingIntentSchema.safeParse({
      listingId: "invalid-uuid-string",
      checkIn: "2026-10-01",
      checkOut: "2026-10-05",
      guests: { adults: 2, children: 0, infants: 0, pets: 0 },
    });
    expect(badUuid.success).toBe(false);

    // Invalid date order: checkOut before checkIn
    const invertedDates = bookingIntentSchema.safeParse({
      listingId: "b0000000-0000-0000-0000-000000000001",
      checkIn: "2026-10-10",
      checkOut: "2026-10-05",
      guests: { adults: 2, children: 0, infants: 0, pets: 0 },
    });
    expect(invertedDates.success).toBe(false);

    // Invalid guest count: 0 adults
    const zeroAdults = bookingIntentSchema.safeParse({
      listingId: "b0000000-0000-0000-0000-000000000001",
      checkIn: "2026-10-01",
      checkOut: "2026-10-05",
      guests: { adults: 0, children: 1, infants: 0, pets: 0 },
    });
    expect(zeroAdults.success).toBe(false);
  });

  it("formats Zod validation errors without leaking sensitive structures", () => {
    const result = loginSchema.safeParse({ email: "invalid", password: "" });
    expect(result.success).toBe(false);
    if (!result.success) {
      const formatted = formatZodError(result.error);
      expect(formatted.code).toBe("VALIDATION_ERROR");
      expect(formatted.issues.length).toBeGreaterThan(0);
      expect(formatted.message).toContain("email");
    }
  });
});

describe("Stage 1 Security: Ownership Assertion", () => {
  it("allows resource owner to access their own resource", async () => {
    const ownerId = "u-123";
    const actorId = "u-123";
    const allowed = await assertOwnership(ownerId, actorId, false);
    expect(allowed).toBe(true);
  });

  it("rejects non-owner when allowAdmin is false", async () => {
    const ownerId = "u-123";
    const actorId = "u-456";
    await expect(assertOwnership(ownerId, actorId, false)).rejects.toThrow(AuthError);
  });
});
