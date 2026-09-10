import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { supabaseAdmin } from "@/lib/supabase/server";
import { addToWishlist } from "@/lib/data/wishlist";
import { createVerifiedReview } from "@/lib/data/reviews";
import { startConversation } from "@/lib/data/messaging";
import { createNotification } from "@/lib/data/notifications";

describe("Stage 6 Concurrency & Race Condition Protection Tests", () => {
  let testListingId: string;
  let testHostId: string;
  let testGuestId: string;
  let testBookingId: string;
  const createdReviewIds: string[] = [];

  const createdConversationIds: string[] = [];

  beforeAll(async () => {
    // 1. Get published listing with host
    const { data: listings } = await supabaseAdmin
      .from("listings")
      .select("id, host_id")
      .eq("status", "published")
      .limit(1);

    if (listings && listings.length > 0) {
      testListingId = listings[0].id;
      testHostId = listings[0].host_id;
    } else {
      throw new Error("No published listing found for concurrency tests.");
    }

    // 2. Get test guest (pick a distinct profile)
    const { data: profiles } = await supabaseAdmin
      .from("profiles")
      .select("id")
      .neq("id", testHostId)
      .order("id");

    if (profiles && profiles.length >= 3) {
      testGuestId = profiles[2].id;
    } else if (profiles && profiles.length >= 2) {
      testGuestId = profiles[1].id;
    } else if (profiles && profiles.length > 0) {
      testGuestId = profiles[0].id;
    } else {
      throw new Error("Guest profile required for concurrency tests.");
    }

    // 3. Create a completed & paid booking for concurrency review testing
    const { data: booking, error: bErr } = await supabaseAdmin
      .from("bookings")
      .insert({
        listing_id: testListingId,
        guest_id: testGuestId,
        check_in: "2024-06-01",
        check_out: "2024-06-05",
        guests_count: 1,
        total_price: 300,
        currency: "USD",
        status: "completed",
        payment_status: "succeeded",
      })
      .select("id")
      .single();

    if (bErr || !booking) {
      throw new Error(`Failed to create test booking: ${bErr?.message}`);
    }
    testBookingId = booking.id;
  });

  afterAll(async () => {
    if (createdReviewIds.length > 0) {
      await supabaseAdmin.from("reviews").delete().in("id", createdReviewIds);
    }
    if (createdConversationIds.length > 0) {
      await supabaseAdmin.from("messages").delete().in("conversation_id", createdConversationIds);
      await supabaseAdmin.from("conversations").delete().in("id", createdConversationIds);
    }
    if (testBookingId) {
      await supabaseAdmin.from("reviews").delete().eq("booking_id", testBookingId);
      await supabaseAdmin.from("bookings").delete().eq("id", testBookingId);
    }
    await supabaseAdmin.from("wishlist_items").delete().eq("user_id", testGuestId);
    await supabaseAdmin.from("favorites").delete().eq("user_id", testGuestId);
  });

  it("CONCURRENCY 1: Simultaneous wishlist additions resolve safely with exactly 1 row", async () => {
    // 3 simultaneous calls to addToWishlist
    await Promise.all([
      addToWishlist(testGuestId, testListingId),
      addToWishlist(testGuestId, testListingId),
      addToWishlist(testGuestId, testListingId),
    ]);

    const { data: rows } = await supabaseAdmin
      .from("wishlist_items")
      .select("id")
      .eq("user_id", testGuestId)
      .eq("listing_id", testListingId);

    expect(rows?.length).toBe(1);
  });

  it("CONCURRENCY 2: Simultaneous duplicate review submissions allow exactly 1 to succeed", async () => {
    const results = await Promise.allSettled([
      createVerifiedReview(testGuestId, testListingId, {
        bookingId: testBookingId,
        rating: 5,
        comment: "First concurrent review attempt",
      }),
      createVerifiedReview(testGuestId, testListingId, {
        bookingId: testBookingId,
        rating: 4,
        comment: "Second concurrent review attempt",
      }),
    ]);

    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");

    // Exactly one must succeed, the other rejected due to unique constraint or eligibility check
    expect(fulfilled.length).toBe(1);
    expect(rejected.length).toBe(1);

    if (fulfilled[0].status === "fulfilled") {
      createdReviewIds.push(fulfilled[0].value.id);
    }

    const { data: dbReviews } = await supabaseAdmin
      .from("reviews")
      .select("id")
      .eq("booking_id", testBookingId);

    expect(dbReviews?.length).toBe(1);
  });

  it("CONCURRENCY 3: Simultaneous conversation creation returns the same conversation without duplication", async () => {
    const [res1, res2] = await Promise.all([
      startConversation(testGuestId, testListingId, "Simultaneous message A"),
      startConversation(testGuestId, testListingId, "Simultaneous message B"),
    ]);

    expect(res1.conversationId).toBe(res2.conversationId);
    createdConversationIds.push(res1.conversationId);

    const { data: convs } = await supabaseAdmin
      .from("conversations")
      .select("id")
      .eq("id", res1.conversationId);

    expect(convs?.length).toBe(1);
  });

  it("CONCURRENCY 4: Simultaneous notification creation with same idempotency key produces exactly 1 record", async () => {
    const key = `race_notif_${Date.now()}`;

    const [notif1, notif2] = await Promise.all([
      createNotification({
        userId: testGuestId,
        type: "payment_succeeded",
        title: "Stage6 Concurrent Event",
        body: "Payment processed successfully.",
        idempotencyKey: key,
      }),
      createNotification({
        userId: testGuestId,
        type: "payment_succeeded",
        title: "Stage6 Concurrent Event",
        body: "Payment processed successfully.",
        idempotencyKey: key,
      }),
    ]);

    expect(notif1.success).toBe(true);
    expect(notif2.success).toBe(true);

    const { data: notifRows } = await supabaseAdmin
      .from("notifications")
      .select("id")
      .eq("user_id", testGuestId)
      .eq("idempotency_key", key);

    expect(notifRows?.length).toBe(1);

    // Clean up
    await supabaseAdmin.from("notifications").delete().eq("idempotency_key", key);
  });
});
