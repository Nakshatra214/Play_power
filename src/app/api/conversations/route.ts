import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/server";
import {
  getUserConversations,
  startConversation,
  MessagingError,
} from "@/lib/data/messaging";
import { createConversationSchema, formatZodError } from "@/lib/validation/schemas";
import { bookingRateLimiter } from "@/lib/security/rate-limiter";
import { z } from "zod";

/**
 * GET /api/conversations
 * Returns all conversations for the authenticated user (guest or host).
 */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: "Authentication required to view messages." } },
      { status: 401 }
    );
  }

  try {
    const conversations = await getUserConversations(user.id);
    return NextResponse.json({ conversations });
  } catch (err: unknown) {
    if (err instanceof MessagingError) {
      return NextResponse.json(
        { error: { code: err.code, message: err.message } },
        { status: err.statusCode }
      );
    }
    console.error("Error in GET /api/conversations:", err);
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR", message: "Failed to load conversations." } },
      { status: 500 }
    );
  }
}

/**
 * POST /api/conversations
 * Initiates or returns a conversation with a host and sends an initial message.
 */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: "Authentication required to message hosts." } },
      { status: 401 }
    );
  }

  const rateLimit = await bookingRateLimiter.check(user.id, 15, 60_000);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: { code: "RATE_LIMITED", message: "Too many messages sent. Please wait." } },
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
    const { listingId, bookingId, initialMessage } = createConversationSchema.parse(body);
    const result = await startConversation(user.id, listingId, initialMessage, bookingId);
    return NextResponse.json(result, { status: 201 });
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
    console.error("Error in POST /api/conversations:", err);
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR", message: "Failed to start conversation." } },
      { status: 500 }
    );
  }
}
