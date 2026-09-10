import { describe, it, expect } from "vitest";
import {
  updateProfileSchema,
  wishlistMutationSchema,
} from "@/lib/validation/schemas";

describe("Stage 6 Unit Tests: Profile & Wishlist Validation Schemas", () => {
  describe("updateProfileSchema", () => {
    it("validates valid profile update", () => {
      const payload = {
        displayName: "John Doe",
        bio: "Passionate traveler and foodie exploring the world.",
        avatarUrl: "https://example.com/avatar.jpg",
      };

      const result = updateProfileSchema.safeParse(payload);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.displayName).toBe("John Doe");
        expect(result.data.bio).toBe("Passionate traveler and foodie exploring the world.");
        expect(result.data.avatarUrl).toBe("https://example.com/avatar.jpg");
      }
    });

    it("allows optional fields or null avatar", () => {
      const payload = {
        displayName: "Jane",
        bio: null,
        avatarUrl: null,
      };

      const result = updateProfileSchema.safeParse(payload);
      expect(result.success).toBe(true);
    });

    it("rejects display name that is too long (> 50 chars)", () => {
      const payload = {
        displayName: "A".repeat(51),
      };

      const result = updateProfileSchema.safeParse(payload);
      expect(result.success).toBe(false);
    });

    it("rejects bio that is too long (> 500 chars)", () => {
      const payload = {
        bio: "A".repeat(501),
      };

      const result = updateProfileSchema.safeParse(payload);
      expect(result.success).toBe(false);
    });

    it("strips or ignores unauthorized role tampering fields", () => {
      const payload = {
        displayName: "Hacker",
        role: "admin",
        is_host: true,
        is_admin: true,
      };

      const result = updateProfileSchema.safeParse(payload);
      expect(result.success).toBe(true);
      if (result.success) {
        // Zod strips unrecognized keys according to schema definition
        expect((result.data as Record<string, unknown>).role).toBeUndefined();
        expect((result.data as Record<string, unknown>).is_host).toBeUndefined();
        expect((result.data as Record<string, unknown>).is_admin).toBeUndefined();
      }
    });
  });

  describe("wishlistMutationSchema", () => {
    it("validates valid UUID listingId", () => {
      const payload = {
        listingId: "11111111-1111-4111-8111-111111111111",
      };

      const result = wishlistMutationSchema.safeParse(payload);
      expect(result.success).toBe(true);
    });

    it("rejects invalid UUID listingId", () => {
      const payload = {
        listingId: "not-a-uuid",
      };

      const result = wishlistMutationSchema.safeParse(payload);
      expect(result.success).toBe(false);
    });

    it("rejects missing listingId", () => {
      const payload = {};
      const result = wishlistMutationSchema.safeParse(payload);
      expect(result.success).toBe(false);
    });
  });
});
