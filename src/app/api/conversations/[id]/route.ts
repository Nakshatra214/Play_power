import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/server";
import { getConversationDetails, MessagingError } from "@/lib/data/messaging";
import { isValidUuid } from "@/lib/validation/sanitizer";

/**
 * GET /api/conversations/[id]
 * Loads conversation details and messages.
 * Strictly verifies participant authorization.
 */
export async function GET(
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
    const details = await getConversationDetails(user.id, conversationId);
    return NextResponse.json(details);
  } catch (err: unknown) {
    if (err instanceof MessagingError) {
      return NextResponse.json(
        { error: { code: err.code, message: err.message } },
        { status: err.statusCode }
      );
    }
    console.error("Error in GET /api/conversations/[id]:", err);
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR", message: "Failed to load conversation." } },
      { status: 500 }
    );
  }
}
