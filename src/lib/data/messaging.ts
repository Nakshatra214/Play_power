import "server-only";
import { supabaseAdmin } from "@/lib/supabase/server";
import { createNotification } from "@/lib/data/notifications";

export class MessagingError extends Error {
  code: string;
  statusCode: number;

  constructor(code: string, message: string, statusCode = 400) {
    super(message);
    this.name = "MessagingError";
    this.code = code;
    this.statusCode = statusCode;
  }
}

export interface ConversationParticipant {
  id: string;
  fullName: string;
  avatarUrl: string | null;
  role: string;
}

export interface ConversationSummary {
  id: string;
  listingId: string;
  listingTitle: string;
  listingCity: string;
  listingPhotoUrl: string;
  bookingId: string | null;
  otherParticipant: ConversationParticipant;
  lastMessage: {
    body: string;
    senderId: string;
    createdAt: string;
  } | null;
  unreadCount: number;
  updatedAt: string;
}

export interface MessageItem {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  senderAvatarUrl: string | null;
  body: string;
  readAt: string | null;
  createdAt: string;
}

/**
 * Lists all conversations where the user is either the guest or the host.
 */
export async function getUserConversations(userId: string): Promise<ConversationSummary[]> {
  const { data: convs, error } = await supabaseAdmin
    .from("conversations")
    .select(
      `
      id,
      listing_id,
      booking_id,
      guest_id,
      host_id,
      created_at,
      updated_at,
      listing:listing_id (
        id,
        title,
        city,
        country,
        photos:listing_photos (
          storage_path,
          is_hero
        )
      ),
      guest:guest_id (
        id,
        full_name,
        avatar_url,
        role
      ),
      host:host_id (
        id,
        full_name,
        avatar_url,
        role
      )
    `
    )
    .or(`guest_id.eq.${userId},host_id.eq.${userId}`)
    .order("updated_at", { ascending: false });

  if (error) {
    console.error("Error retrieving conversations:", error);
    throw new MessagingError("DATABASE_ERROR", "Failed to retrieve conversations.", 500);
  }

  if (!convs) return [];

  const summaries: ConversationSummary[] = [];

  for (const c of convs) {
    const isGuest = c.guest_id === userId;
    const rawOther = isGuest ? c.host : c.guest;
    const other = Array.isArray(rawOther) ? rawOther[0] : rawOther;

    const rawListing = Array.isArray(c.listing) ? c.listing[0] : c.listing;
    const photos = (rawListing?.photos || []) as Array<{ storage_path: string; is_hero: boolean }>;
    const heroPhoto = photos.find((p) => p.is_hero) || photos[0];
    const listingPhotoUrl = heroPhoto ? heroPhoto.storage_path : "/images/placeholder-listing.jpg";

    // Get last message
    const { data: lastMsg } = await supabaseAdmin
      .from("messages")
      .select("body, sender_id, created_at")
      .eq("conversation_id", c.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    // Count unread messages sent by the other party
    const { count: unreadCount } = await supabaseAdmin
      .from("messages")
      .select("id", { count: "exact", head: true })
      .eq("conversation_id", c.id)
      .neq("sender_id", userId)
      .is("read_at", null);

    summaries.push({
      id: c.id,
      listingId: c.listing_id,
      listingTitle: rawListing?.title || "Listing",
      listingCity: rawListing?.city || "",
      listingPhotoUrl,
      bookingId: c.booking_id,
      otherParticipant: {
        id: other?.id || "",
        fullName: other?.full_name || "User",
        avatarUrl: other?.avatar_url || null,
        role: other?.role || "guest",
      },
      lastMessage: lastMsg
        ? {
            body: lastMsg.body,
            senderId: lastMsg.sender_id,
            createdAt: lastMsg.created_at,
          }
        : null,
      unreadCount: unreadCount || 0,
      updatedAt: c.updated_at,
    });
  }

  return summaries;
}

/**
 * Initiates or retrieves an existing conversation between a guest and a listing host.
 */
export async function startConversation(
  guestId: string,
  listingId: string,
  initialMessage: string,
  bookingId?: string
): Promise<{ conversationId: string; messageId: string }> {
  // 1. Load listing to determine authoritative host
  const { data: listing, error: listError } = await supabaseAdmin
    .from("listings")
    .select("id, host_id, title, status, deleted_at")
    .eq("id", listingId)
    .maybeSingle();

  if (listError || !listing) {
    throw new MessagingError("LISTING_NOT_FOUND", "Listing does not exist.", 404);
  }

  if (listing.status !== "published" || listing.deleted_at) {
    throw new MessagingError("LISTING_UNAVAILABLE", "Cannot contact host for an unpublished listing.", 400);
  }

  const hostId = listing.host_id;

  // 2. Prevent user from messaging themselves
  if (guestId === hostId) {
    throw new MessagingError("SELF_MESSAGE", "You cannot send messages to yourself.", 400);
  }

  // 3. Find or create conversation
  let conversationId: string;
  const { data: existingConv } = await supabaseAdmin
    .from("conversations")
    .select("id")
    .eq("listing_id", listingId)
    .eq("guest_id", guestId)
    .maybeSingle();

  const now = new Date().toISOString();

  if (existingConv) {
    conversationId = existingConv.id;
    await supabaseAdmin
      .from("conversations")
      .update({ updated_at: now })
      .eq("id", conversationId);
  } else {
    const { data: newConv, error: createError } = await supabaseAdmin
      .from("conversations")
      .insert({
        listing_id: listingId,
        booking_id: bookingId || null,
        guest_id: guestId,
        host_id: hostId,
        updated_at: now,
      })
      .select("id")
      .single();

    if (createError || !newConv) {
      if (createError?.code === "23505") {
        // Race condition: another concurrent call created the conversation
        const { data: raceConv } = await supabaseAdmin
          .from("conversations")
          .select("id")
          .eq("listing_id", listingId)
          .eq("guest_id", guestId)
          .maybeSingle();

        if (raceConv) {
          conversationId = raceConv.id;
        } else {
          throw new MessagingError("DATABASE_ERROR", "Failed to resolve conversation.", 500);
        }
      } else {
        console.error("Error creating conversation:", createError);
        throw new MessagingError("DATABASE_ERROR", "Failed to start conversation.", 500);
      }
    } else {
      conversationId = newConv.id;
    }
  }

  // 4. Insert initial message
  const cleanBody = initialMessage.trim().slice(0, 2000);
  const { data: msg, error: msgError } = await supabaseAdmin
    .from("messages")
    .insert({
      conversation_id: conversationId,
      sender_id: guestId,
      body: cleanBody,
    })
    .select("id")
    .single();

  if (msgError || !msg) {
    console.error("Error creating initial message:", msgError);
    throw new MessagingError("DATABASE_ERROR", "Failed to send message.", 500);
  }

  // 5. Notify host of new message
  await createNotification({
    userId: hostId,
    type: "new_message",
    title: "New Message from Guest",
    body: cleanBody.length > 80 ? `${cleanBody.slice(0, 77)}...` : cleanBody,
    href: `/messages?conversationId=${conversationId}`,
    idempotencyKey: `msg_notif_${msg.id}`,
    metadata: { conversationId, listingId, senderId: guestId },
  }).catch((err) => console.warn("Could not dispatch message notification:", err));

  return { conversationId, messageId: msg.id };
}

/**
 * Retrieves a conversation and its messages.
 * STRICTLY verifies that the requesting user is a participant (guest or host).
 */
export async function getConversationDetails(
  userId: string,
  conversationId: string
): Promise<{
  conversation: ConversationSummary;
  messages: MessageItem[];
}> {
  // 1. Fetch conversation
  const { data: c, error: convError } = await supabaseAdmin
    .from("conversations")
    .select(
      `
      id,
      listing_id,
      booking_id,
      guest_id,
      host_id,
      created_at,
      updated_at,
      listing:listing_id (
        id,
        title,
        city,
        country,
        photos:listing_photos (
          storage_path,
          is_hero
        )
      ),
      guest:guest_id (
        id,
        full_name,
        avatar_url,
        role
      ),
      host:host_id (
        id,
        full_name,
        avatar_url,
        role
      )
    `
    )
    .eq("id", conversationId)
    .single();

  if (convError || !c) {
    throw new MessagingError("CONVERSATION_NOT_FOUND", "Conversation not found.", 404);
  }

  // 2. Strict participant authorization check
  if (c.guest_id !== userId && c.host_id !== userId) {
    throw new MessagingError(
      "UNAUTHORIZED",
      "You are not authorized to view this conversation.",
      403
    );
  }

  const isGuest = c.guest_id === userId;
  const rawOther = isGuest ? c.host : c.guest;
  const other = Array.isArray(rawOther) ? rawOther[0] : rawOther;

  const rawListing = Array.isArray(c.listing) ? c.listing[0] : c.listing;
  const photos = (rawListing?.photos || []) as Array<{ storage_path: string; is_hero: boolean }>;
  const heroPhoto = photos.find((p) => p.is_hero) || photos[0];
  const listingPhotoUrl = heroPhoto ? heroPhoto.storage_path : "/images/placeholder-listing.jpg";

  // 3. Fetch messages
  const { data: rawMessages, error: msgError } = await supabaseAdmin
    .from("messages")
    .select(
      `
      id,
      conversation_id,
      sender_id,
      body,
      read_at,
      created_at,
      sender:sender_id (
        full_name,
        avatar_url
      )
    `
    )
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true });

  if (msgError) {
    console.error("Error retrieving messages:", msgError);
    throw new MessagingError("DATABASE_ERROR", "Failed to retrieve messages.", 500);
  }

  const messages: MessageItem[] = (rawMessages || []).map((m) => {
    const sender = Array.isArray(m.sender) ? m.sender[0] : m.sender;
    return {
      id: m.id,
      conversationId: m.conversation_id,
      senderId: m.sender_id,
      senderName: sender?.full_name || "User",
      senderAvatarUrl: sender?.avatar_url || null,
      body: m.body,
      readAt: m.read_at,
      createdAt: m.created_at,
    };
  });

  return {
    conversation: {
      id: c.id,
      listingId: c.listing_id,
      listingTitle: rawListing?.title || "Listing",
      listingCity: rawListing?.city || "",
      listingPhotoUrl,
      bookingId: c.booking_id,
      otherParticipant: {
        id: other?.id || "",
        fullName: other?.full_name || "User",
        avatarUrl: other?.avatar_url || null,
        role: other?.role || "guest",
      },
      lastMessage:
        messages.length > 0
          ? {
              body: messages[messages.length - 1].body,
              senderId: messages[messages.length - 1].senderId,
              createdAt: messages[messages.length - 1].createdAt,
            }
          : null,
      unreadCount: 0,
      updatedAt: c.updated_at,
    },
    messages,
  };
}

/**
 * Appends a message to an existing conversation.
 * Strictly verifies sender participant membership.
 */
export async function appendMessage(
  senderId: string,
  conversationId: string,
  body: string
): Promise<MessageItem> {
  // 1. Verify participant membership
  const { data: c, error: convError } = await supabaseAdmin
    .from("conversations")
    .select("id, guest_id, host_id, listing_id")
    .eq("id", conversationId)
    .single();

  if (convError || !c) {
    throw new MessagingError("CONVERSATION_NOT_FOUND", "Conversation does not exist.", 404);
  }

  if (c.guest_id !== senderId && c.host_id !== senderId) {
    throw new MessagingError("UNAUTHORIZED", "You cannot post messages to this conversation.", 403);
  }

  const recipientId = c.guest_id === senderId ? c.host_id : c.guest_id;
  const cleanBody = body.trim().slice(0, 2000);
  const now = new Date().toISOString();

  // 2. Insert message
  const { data: msg, error: msgError } = await supabaseAdmin
    .from("messages")
    .insert({
      conversation_id: conversationId,
      sender_id: senderId,
      body: cleanBody,
    })
    .select(
      `
      id,
      conversation_id,
      sender_id,
      body,
      read_at,
      created_at,
      sender:sender_id (
        full_name,
        avatar_url
      )
    `
    )
    .single();

  if (msgError || !msg) {
    console.error("Error sending message:", msgError);
    throw new MessagingError("DATABASE_ERROR", "Failed to send message.", 500);
  }

  // 3. Update conversation timestamp
  await supabaseAdmin
    .from("conversations")
    .update({ updated_at: now })
    .eq("id", conversationId);

  // 4. Notify recipient
  await createNotification({
    userId: recipientId,
    type: "new_message",
    title: "New Message Received",
    body: cleanBody.length > 80 ? `${cleanBody.slice(0, 77)}...` : cleanBody,
    href: `/messages?conversationId=${conversationId}`,
    idempotencyKey: `msg_notif_${msg.id}`,
    metadata: { conversationId, senderId },
  }).catch((err) => console.warn("Could not dispatch message notification:", err));

  const sender = Array.isArray(msg.sender) ? msg.sender[0] : msg.sender;

  return {
    id: msg.id,
    conversationId: msg.conversation_id,
    senderId: msg.sender_id,
    senderName: sender?.full_name || "User",
    senderAvatarUrl: sender?.avatar_url || null,
    body: msg.body,
    readAt: msg.read_at,
    createdAt: msg.created_at,
  };
}

/**
 * Marks messages sent by the other participant as read.
 */
export async function markConversationAsRead(
  userId: string,
  conversationId: string
): Promise<void> {
  const now = new Date().toISOString();

  const { error } = await supabaseAdmin
    .from("messages")
    .update({ read_at: now })
    .eq("conversation_id", conversationId)
    .neq("sender_id", userId)
    .is("read_at", null);

  if (error) {
    console.error("Error marking messages read:", error);
    throw new MessagingError("DATABASE_ERROR", "Failed to mark messages as read.", 500);
  }
}
