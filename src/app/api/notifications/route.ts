import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/server";
import { getUserNotifications, NotificationError } from "@/lib/data/notifications";

/**
 * GET /api/notifications
 * Returns authenticated user's notifications and unread count.
 */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: "Authentication required to view notifications." } },
      { status: 401 }
    );
  }

  try {
    const data = await getUserNotifications(user.id);
    return NextResponse.json(data);
  } catch (err: unknown) {
    if (err instanceof NotificationError) {
      return NextResponse.json(
        { error: { code: err.code, message: err.message } },
        { status: err.statusCode }
      );
    }
    console.error("Error in GET /api/notifications:", err);
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR", message: "Failed to load notifications." } },
      { status: 500 }
    );
  }
}
