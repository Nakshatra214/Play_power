import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/server";
import { markConversationAsRead, MessagingError } from "@/lib/data/messaging";
import { isValidUuid } from "@/lib/validation/sanitizer";

/**
 * POST /api/conversations/[id]/read
 * Marks incoming messages in this conversation as read.
 */
export async function POST(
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

  const { id: conversationId } = await props.params;
  if (!conversationId || !isValidUuid(conversationId)) {
    return NextResponse.json(
      { error: { code: "BAD_REQUEST", message: "Invalid conversation ID format." } },
      { status: 400 }
    );
  }

  try {
    await markConversationAsRead(user.id, conversationId);
    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    if (err instanceof MessagingError) {
      return NextResponse.json(
        { error: { code: err.code, message: err.message } },
        { status: err.statusCode }
      );
    }
    console.error("Error in POST /api/conversations/[id]/read:", err);
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR", message: "Failed to mark as read." } },
      { status: 500 }
    );
  }
}
