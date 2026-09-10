import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/server";
import { markAllNotificationsAsRead, NotificationError } from "@/lib/data/notifications";

/**
 * POST /api/notifications/read-all
 * Marks all notifications for the authenticated user as read.
 */
export async function POST() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: "Authentication required." } },
      { status: 401 }
    );
  }

  try {
    await markAllNotificationsAsRead(user.id);
    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    if (err instanceof NotificationError) {
      return NextResponse.json(
        { error: { code: err.code, message: err.message } },
        { status: err.statusCode }
      );
    }
    console.error("Error in POST /api/notifications/read-all:", err);
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR", message: "Failed to mark all notifications read." } },
      { status: 500 }
    );
  }
}
