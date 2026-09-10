import "server-only";
import { supabaseAdmin } from "@/lib/supabase/server";

export type NotificationType =
  | "booking_confirmed"
  | "booking_cancelled"
  | "payment_failed"
  | "new_review"
  | "listing_published"
  | "new_message"
  | "payment_succeeded"
  | "booking_created";

export interface CreateNotificationInput {
  userId: string;
  type: NotificationType;
  title: string;
  body?: string;
  href?: string;
  idempotencyKey?: string;
  metadata?: Record<string, unknown>;
}

export interface NotificationItem {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  body: string | null;
  href: string | null;
  isRead: boolean;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

export class NotificationError extends Error {
  code: string;
  statusCode: number;

  constructor(code: string, message: string, statusCode = 400) {
    super(message);
    this.name = "NotificationError";
    this.code = code;
    this.statusCode = statusCode;
  }
}

/**
 * Dispatches an in-app notification to a user with idempotency protection.
 */
export async function createNotification(
  input: CreateNotificationInput
): Promise<{ success: boolean; notificationId?: string; isDuplicate?: boolean }> {
  const { userId, type, title, body, href, idempotencyKey, metadata } = input;

  // 1. If idempotency key provided, check for existing notification
  if (idempotencyKey) {
    const { data: existing } = await supabaseAdmin
      .from("notifications")
      .select("id")
      .eq("user_id", userId)
      .eq("idempotency_key", idempotencyKey)
      .maybeSingle();

    if (existing) {
      return { success: true, notificationId: existing.id, isDuplicate: true };
    }
  }

  // 2. Insert notification
  const { data, error } = await supabaseAdmin
    .from("notifications")
    .insert({
      user_id: userId,
      type,
      title,
      body: body || null,
      href: href || null,
      idempotency_key: idempotencyKey || null,
      metadata: metadata || null,
      is_read: false,
    })
    .select("id")
    .single();

  if (error) {
    // Check if unique index caught duplicate
    if (error.code === "23505") {
      return { success: true, isDuplicate: true };
    }
    console.error("Error creating notification:", error);
    throw new NotificationError("DATABASE_ERROR", "Failed to create notification.", 500);
  }

  return { success: true, notificationId: data.id, isDuplicate: false };
}

/**
 * Retrieves notifications for the authenticated user and calculates accurate unread count.
 */
export async function getUserNotifications(
  userId: string,
  limit = 40
): Promise<{ notifications: NotificationItem[]; unreadCount: number }> {
  const { data, error } = await supabaseAdmin
    .from("notifications")
    .select("id, user_id, type, title, body, href, is_read, metadata, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    console.error("Error fetching notifications:", error);
    throw new NotificationError("DATABASE_ERROR", "Failed to retrieve notifications.", 500);
  }

  const notifications = (data || []).map((row) => {
    const meta = (row.metadata || {}) as Record<string, unknown>;
    const bookingId = (meta.booking_id || meta.bookingId) as string | undefined;
    const conversationId = (meta.conversationId || meta.conversation_id) as string | undefined;

    let computedHref = row.href;
    if (!computedHref) {
      if (row.type === "booking_confirmed" || row.type === "booking_created" || row.type === "booking_cancelled") {
        computedHref = bookingId ? `/trips/${bookingId}` : "/trips";
      } else if (row.type === "new_message") {
        computedHref = conversationId ? `/messages?conversationId=${conversationId}` : "/messages";
      }
    }

    return {
      id: row.id,
      userId: row.user_id,
      type: row.type as NotificationType,
      title: row.title,
      body: row.body,
      href: computedHref,
      isRead: Boolean(row.is_read),
      metadata: row.metadata as Record<string, unknown> | null,
      createdAt: row.created_at,
    };
  });

  // Count unread
  const { count, error: countError } = await supabaseAdmin
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("is_read", false);

  const unreadCount = countError ? notifications.filter((n) => !n.isRead).length : count || 0;

  return { notifications, unreadCount };
}

/**
 * Marks a specific notification as read.
 * Strictly verifies user ownership.
 */
export async function markNotificationAsRead(
  userId: string,
  notificationId: string
): Promise<void> {
  const { error } = await supabaseAdmin
    .from("notifications")
    .update({ is_read: true })
    .eq("id", notificationId)
    .eq("user_id", userId);

  if (error) {
    console.error("Error marking notification read:", error);
    throw new NotificationError("DATABASE_ERROR", "Failed to update notification.", 500);
  }
}

/**
 * Marks all unread notifications for a user as read.
 */
export async function markAllNotificationsAsRead(userId: string): Promise<void> {
  const { error } = await supabaseAdmin
    .from("notifications")
    .update({ is_read: true })
    .eq("user_id", userId);

  if (error) {
    console.error("Error marking all notifications read:", error);
    throw new NotificationError("DATABASE_ERROR", "Failed to mark notifications read.", 500);
  }
}
