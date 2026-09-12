import { NextResponse } from "next/server";
import { getCurrentUser, assertNotSuspended, AuthError } from "@/lib/auth/server";
import { appendMessage, MessagingError } from "@/lib/data/messaging";
import { sendMessageSchema, formatZodError } from "@/lib/validation/schemas";
import { messagingRateLimiter } from "@/lib/security/rate-limiter";
import { isValidUuid } from "@/lib/validation/sanitizer";
import { z } from "zod";

/**
 * POST /api/conversations/[id]/messages
 * Appends a message to an existing conversation.
 * Verifies participant authorization and sender identity server-side.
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

  try {
    await assertNotSuspended(user.id);
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json(
        { error: { code: err.code, message: err.message } },
        { status: err.statusCode }
      );
    }
  }

  const { id: conversationId } = await props.params;
  if (!conversationId || !isValidUuid(conversationId)) {
    return NextResponse.json(
      { error: { code: "BAD_REQUEST", message: "Invalid conversation ID format." } },
      { status: 400 }
    );
  }

  const rateLimit = await messagingRateLimiter.check(user.id, 25, 60_000);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: { code: "RATE_LIMITED", message: "Too many messages. Please slow down." } },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: { code: "BAD_REQUEST", message: "Invalid JSON in request body." } },
      { status: 400 }
    );
  }

  try {
    const { body: messageText } = sendMessageSchema.parse(body);
    const message = await appendMessage(user.id, conversationId, messageText);
    return NextResponse.json({ message }, { status: 201 });
  } catch (err: unknown) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: formatZodError(err) }, { status: 422 });
    }
    if (err instanceof MessagingError) {
      return NextResponse.json(
        { error: { code: err.code, message: err.message } },
        { status: err.statusCode }
      );
    }
    console.error("Error in POST /api/conversations/[id]/messages:", err);
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR", message: "Failed to send message." } },
      { status: 500 }
    );
  }
}
