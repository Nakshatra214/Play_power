import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { GET as handleGetNotifications } from "@/app/api/notifications/route";
import { PATCH as handleMarkNotificationRead } from "@/app/api/notifications/[id]/read/route";
import { POST as handleMarkAllRead } from "@/app/api/notifications/read-all/route";
import { supabaseAdmin } from "@/lib/supabase/server";
import {
  createNotification,
  getUserNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
} from "@/lib/data/notifications";

describe("Stage 6 Integration: Notifications System & Idempotency", () => {
  const dummyUUID = "00000000-0000-4000-8000-000000000001";
  let testUserIdA: string;
  let testUserIdB: string;
  const createdNotificationIds: string[] = [];

  beforeAll(async () => {
    // 0. Get listing host_id to avoid selecting the host that receives notifications from other tests
    const { data: listings } = await supabaseAdmin
      .from("listings")
      .select("host_id")
      .eq("status", "published")
      .limit(1);
    const hostId = listings?.[0]?.host_id;

    // 1. Get distinct test profiles that are not the active host
    const { data: profiles } = await supabaseAdmin
      .from("profiles")
      .select("id")
      .neq("id", hostId || "")
      .order("id");

    if (profiles && profiles.length >= 2) {
      testUserIdA = profiles[0].id;
      testUserIdB = profiles[1].id;
    } else {
      throw new Error("At least two non-host profiles required for notification tests.");
    }
  });

  afterAll(async () => {
    if (createdNotificationIds.length > 0) {
      await supabaseAdmin.from("notifications").delete().in("id", createdNotificationIds);
    }
    // Clean up test users notifications
    await supabaseAdmin
      .from("notifications")
      .delete()
      .like("title", "%Stage6 Test%");
  });

  describe("API Authentication Boundaries", () => {
    it("GET /api/notifications: Rejects unauthenticated request with 401", async () => {
      const response = await handleGetNotifications();
      expect(response.status).toBe(401);
      const body = await response.json();
      expect(body.error.code).toBe("UNAUTHORIZED");
    });

    it("PATCH /api/notifications/[id]/read: Rejects unauthenticated request with 401", async () => {
      const response = await handleMarkNotificationRead(
        new Request(`http://localhost:3000/api/notifications/${dummyUUID}/read`),
        { params: Promise.resolve({ id: dummyUUID }) }
      );
      expect(response.status).toBe(401);
    });

    it("POST /api/notifications/read-all: Rejects unauthenticated request with 401", async () => {
      const response = await handleMarkAllRead();
      expect(response.status).toBe(401);
    });
  });

  describe("Domain Operations & Idempotency", () => {
    const testIdempotencyKey = `evt_test_stage6_${Date.now()}`;

    it("creates a notification successfully and derives accurate unread count", async () => {
      const result = await createNotification({
        userId: testUserIdA,
        type: "booking_confirmed",
        title: "Stage6 Test: Reservation Confirmed",
        body: "Your booking for The Glass House is confirmed!",
        href: "/trips",
        idempotencyKey: testIdempotencyKey,
      });

      expect(result.success).toBe(true);
      expect(result.notificationId).toBeDefined();
      createdNotificationIds.push(result.notificationId!);

      const { notifications, unreadCount } = await getUserNotifications(testUserIdA);
      expect(unreadCount).toBeGreaterThanOrEqual(1);

      const found = notifications.find((n) => n.id === result.notificationId);
      expect(found).toBeDefined();
      expect(found?.title).toBe("Stage6 Test: Reservation Confirmed");
      expect(found?.isRead).toBe(false);
    });

    it("IDEMPOTENCY: Retrying event with same idempotency key does not duplicate notification", async () => {
      // Send identical notification with identical idempotencyKey
      const notifRetry = await createNotification({
        userId: testUserIdA,
        type: "booking_confirmed",
        title: "Stage6 Test: Reservation Confirmed",
        body: "Your booking for The Glass House is confirmed!",
        href: "/trips",
        idempotencyKey: testIdempotencyKey,
      });

      // Should return isDuplicate: true and existing notificationId
      expect(notifRetry.isDuplicate).toBe(true);
      expect(notifRetry.notificationId).toBe(createdNotificationIds[0]);

      // Check in DB that only 1 record exists with this idempotency key for this user
      const { data: dbRecords } = await supabaseAdmin
        .from("notifications")
        .select("id")
        .eq("user_id", testUserIdA)
        .eq("idempotency_key", testIdempotencyKey);

      expect(dbRecords?.length).toBe(1);
    });

    it("marks single notification as read", async () => {
      const targetId = createdNotificationIds[0];
      await markNotificationAsRead(testUserIdA, targetId);

      const { notifications } = await getUserNotifications(testUserIdA);
      const found = notifications.find((n) => n.id === targetId);
      expect(found?.isRead).toBe(true);
    });

    it("marks all notifications as read cleanly", async () => {
      // Create another unread notification
      const secondResult = await createNotification({
        userId: testUserIdA,
        type: "new_message",
        title: "Stage6 Test: New Message",
        body: "Host replied to your inquiry.",
        href: "/messages",
      });
      if (secondResult.notificationId) {
        createdNotificationIds.push(secondResult.notificationId);
      }

      // Mark all read
      await markAllNotificationsAsRead(testUserIdA);

      const { unreadCount } = await getUserNotifications(testUserIdA);
      expect(unreadCount).toBe(0);
    });
  });

  describe("User Isolation Enforcement", () => {
    it("User A cannot affect User B's notification read state", async () => {
      // Create notification for User B
      const userBResult = await createNotification({
        userId: testUserIdB,
        type: "new_review",
        title: "Stage6 Test: Review for Host B",
        body: "A guest left you a 5-star review.",
      });
      if (userBResult.notificationId) {
        createdNotificationIds.push(userBResult.notificationId);
      }

      // User A attempts to mark User B's notification as read
      await markNotificationAsRead(testUserIdA, userBResult.notificationId!);

      // Verify User B's notification is STILL UNREAD because user_id did not match in the UPDATE query
      const { notifications: userBNotifications } = await getUserNotifications(testUserIdB);
      const bFound = userBNotifications.find((n) => n.id === userBResult.notificationId);
      expect(bFound?.isRead).toBe(false);
    });
  });
});
