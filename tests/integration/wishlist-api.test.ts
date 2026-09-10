import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { GET as handleGetWishlist, POST as handleAddToWishlist } from "@/app/api/wishlist/route";
import { DELETE as handleRemoveFromWishlist } from "@/app/api/wishlist/[id]/route";
import { GET as handleCheckWishlist } from "@/app/api/wishlist/check/route";
import { supabaseAdmin } from "@/lib/supabase/server";
import {
  addToWishlist,
  removeFromWishlist,
  getUserWishlist,
  isListingInWishlist,
} from "@/lib/data/wishlist";

describe("Stage 6 Integration: Wishlist / Favorites API & Data Integrity", () => {
  let testUserIdA: string;
  let testUserIdB: string;
  let testListingId: string;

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
      throw new Error("No published listing found for wishlist tests.");
    }

    // 2. Get two test profiles for user isolation tests
    const { data: profiles } = await supabaseAdmin
      .from("profiles")
      .select("id")
      .limit(2);

    if (profiles && profiles.length >= 2) {
      testUserIdA = profiles[0].id;
      testUserIdB = profiles[1].id;
    } else {
      throw new Error("At least two profiles required for wishlist user isolation tests.");
    }

    // Clean any pre-existing wishlist items for these test users
    await supabaseAdmin.from("wishlist_items").delete().in("user_id", [testUserIdA, testUserIdB]);
    await supabaseAdmin.from("favorites").delete().in("user_id", [testUserIdA, testUserIdB]);
  });

  afterAll(async () => {
    await supabaseAdmin.from("wishlist_items").delete().in("user_id", [testUserIdA, testUserIdB]);
    await supabaseAdmin.from("favorites").delete().in("user_id", [testUserIdA, testUserIdB]);
  });

  describe("API Authentication Boundaries", () => {
    it("GET /api/wishlist: Rejects unauthenticated request with 401", async () => {
      const response = await handleGetWishlist();
      expect(response.status).toBe(401);
      const body = await response.json();
      expect(body.error.code).toBe("UNAUTHORIZED");
    });

    it("POST /api/wishlist: Rejects unauthenticated request with 401", async () => {
      const request = new Request("http://localhost:3000/api/wishlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ listingId: testListingId }),
      });

      const response = await handleAddToWishlist(request);
      expect(response.status).toBe(401);
    });

    it("DELETE /api/wishlist/[id]: Rejects unauthenticated request with 401", async () => {
      const request = new Request(`http://localhost:3000/api/wishlist/${testListingId}`);
      const response = await handleRemoveFromWishlist(request, {
        params: Promise.resolve({ id: testListingId }),
      });

      expect(response.status).toBe(401);
    });

    it("GET /api/wishlist/check: Gracefully returns isAuthenticated: false for unauthenticated browser requests", async () => {
      const request = new Request(`http://localhost:3000/api/wishlist/check?listingId=${testListingId}`);
      const response = await handleCheckWishlist(request);
      expect(response.status).toBe(200);
      const body = await response.json();
      expect(body.isAuthenticated).toBe(false);
      expect(body.isFavorited).toBe(false);
    });
  });

  describe("Domain Operations & Idempotency", () => {
    it("adds listing to wishlist and returns updated status", async () => {
      const isSavedInitial = await isListingInWishlist(testUserIdA, testListingId);
      expect(isSavedInitial).toBe(false);

      await addToWishlist(testUserIdA, testListingId);

      const isSavedAfter = await isListingInWishlist(testUserIdA, testListingId);
      expect(isSavedAfter).toBe(true);

      const items = await getUserWishlist(testUserIdA);
      expect(items.length).toBeGreaterThanOrEqual(1);
      const matched = items.find((i) => i.listingId === testListingId);
      expect(matched).toBeDefined();
      expect(matched?.title).toBeDefined();
    });

    it("idempotently handles duplicate add without creating duplicate rows", async () => {
      // Add again
      await addToWishlist(testUserIdA, testListingId);

      const items = await getUserWishlist(testUserIdA);
      const matchingCount = items.filter((i) => i.listingId === testListingId).length;
      expect(matchingCount).toBe(1);
    });

    it("removes listing from wishlist cleanly", async () => {
      await removeFromWishlist(testUserIdA, testListingId);

      const isSaved = await isListingInWishlist(testUserIdA, testListingId);
      expect(isSaved).toBe(false);

      const items = await getUserWishlist(testUserIdA);
      const matched = items.find((i) => i.listingId === testListingId);
      expect(matched).toBeUndefined();
    });
  });

  describe("User Isolation Enforcement", () => {
    it("ensures User A cannot view User B's wishlist items", async () => {
      // Add item for User B
      await addToWishlist(testUserIdB, testListingId);

      // Verify User B has it
      const userBItems = await getUserWishlist(testUserIdB);
      expect(userBItems.some((i) => i.listingId === testListingId)).toBe(true);

      // Verify User A does NOT see User B's wishlist item
      const userAItems = await getUserWishlist(testUserIdA);
      expect(userAItems.some((i) => i.listingId === testListingId)).toBe(false);

      // Clean up User B
      await removeFromWishlist(testUserIdB, testListingId);
    });
  });
});
