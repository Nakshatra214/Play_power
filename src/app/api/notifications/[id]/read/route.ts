import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/server";
import { markNotificationAsRead, NotificationError } from "@/lib/data/notifications";
import { isValidUuid } from "@/lib/validation/sanitizer";

/**
 * PATCH /api/notifications/[id]/read
 * Marks an individual notification as read.
 */
export async function PATCH(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: "Authentication required." } },
      { status: 401 }
    );
  }

  const { id: notificationId } = await props.params;
  if (!notificationId || !isValidUuid(notificationId)) {
    return NextResponse.json(
      { error: { code: "BAD_REQUEST", message: "Invalid notification ID format." } },
      { status: 400 }
    );
  }

  try {
    await markNotificationAsRead(user.id, notificationId);
    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    if (err instanceof NotificationError) {
      return NextResponse.json(
        { error: { code: err.code, message: err.message } },
        { status: err.statusCode }
      );
    }
    console.error("Error in PATCH /api/notifications/[id]/read:", err);
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR", message: "Failed to mark notification read." } },
      { status: 500 }
    );
  }
}
