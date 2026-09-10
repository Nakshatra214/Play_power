import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { GET as handleGetConversations, POST as handleCreateConversation } from "@/app/api/conversations/route";
import { GET as handleGetConversation } from "@/app/api/conversations/[id]/route";
import { POST as handleSendMessage } from "@/app/api/conversations/[id]/messages/route";
import { POST as handleMarkRead } from "@/app/api/conversations/[id]/read/route";
import { supabaseAdmin } from "@/lib/supabase/server";
import {
  startConversation,
  getConversationDetails,
  appendMessage,
  markConversationAsRead,
  getUserConversations,
  MessagingError,
} from "@/lib/data/messaging";

describe("Stage 6 Integration: Messaging System & Participant Authorization Boundaries", () => {
  const dummyUUID = "00000000-0000-4000-8000-000000000001";
  let testListingId: string;
  let testHostId: string;
  let testGuestId: string;
  let unrelatedUserId: string;
  let createdConversationId: string | null = null;

  beforeAll(async () => {
    // 1. Get published listing with its host_id
    const { data: listings } = await supabaseAdmin
      .from("listings")
      .select("id, host_id")
      .eq("status", "published")
      .limit(1);

    if (listings && listings.length > 0) {
      testListingId = listings[0].id;
      testHostId = listings[0].host_id;
    } else {
      throw new Error("No published listing found for messaging tests.");
    }

    // 2. Get two test profiles: one as guest, one as unrelated third-party
    const { data: profiles } = await supabaseAdmin
      .from("profiles")
      .select("id")
      .neq("id", testHostId)
      .order("id")
      .limit(2);

    if (profiles && profiles.length >= 2) {
      testGuestId = profiles[0].id;
      unrelatedUserId = profiles[1].id;
    } else {
      throw new Error("At least two non-host profiles required for messaging tests.");
    }

    // Clean any prior conversation between this guest & listing
    const { data: existing } = await supabaseAdmin
      .from("conversations")
      .select("id")
      .eq("listing_id", testListingId)
      .eq("guest_id", testGuestId);

    if (existing && existing.length > 0) {
      const ids = existing.map((e) => e.id);
      await supabaseAdmin.from("messages").delete().in("conversation_id", ids);
      await supabaseAdmin.from("conversations").delete().in("id", ids);
    }
  });

  afterAll(async () => {
    if (createdConversationId) {
      await supabaseAdmin.from("messages").delete().eq("conversation_id", createdConversationId);
      await supabaseAdmin.from("conversations").delete().eq("id", createdConversationId);
    }
  });

  describe("API Authentication Boundaries", () => {
    it("GET /api/conversations: Rejects unauthenticated request with 401", async () => {
      const response = await handleGetConversations();
      expect(response.status).toBe(401);
      const body = await response.json();
      expect(body.error.code).toBe("UNAUTHORIZED");
    });

    it("POST /api/conversations: Rejects unauthenticated request with 401", async () => {
      const request = new Request("http://localhost:3000/api/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          listingId: testListingId,
          initialMessage: "Is parking included?",
        }),
      });

      const response = await handleCreateConversation(request);
      expect(response.status).toBe(401);
    });

    it("GET /api/conversations/[id]: Rejects unauthenticated request with 401", async () => {
      const request = new Request(`http://localhost:3000/api/conversations/${dummyUUID}`);
      const response = await handleGetConversation(request, {
        params: Promise.resolve({ id: dummyUUID }),
      });

      expect(response.status).toBe(401);
    });

    it("POST /api/conversations/[id]/messages: Rejects unauthenticated request with 401", async () => {
      const request = new Request(`http://localhost:3000/api/conversations/${dummyUUID}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: "Hi" }),
      });

      const response = await handleSendMessage(request, {
        params: Promise.resolve({ id: dummyUUID }),
      });

      expect(response.status).toBe(401);
    });

    it("POST /api/conversations/[id]/read: Rejects unauthenticated request with 401", async () => {
      const response = await handleMarkRead(new Request(`http://localhost:3000/api/conversations/${dummyUUID}/read`), {
        params: Promise.resolve({ id: dummyUUID }),
      });

      expect(response.status).toBe(401);
    });
  });

  describe("Participant Authorization & Messaging Lifecycle (Domain)", () => {
    it("allows guest to start a conversation with listing host and send initial message", async () => {
      const result = await startConversation(
        testGuestId,
        testListingId,
        "Hi host, does the property have fast Wi-Fi?"
      );

      expect(result.conversationId).toBeDefined();
      expect(result.messageId).toBeDefined();
      createdConversationId = result.conversationId;

      // Verify guest sees this conversation in inbox
      const guestConversations = await getUserConversations(testGuestId);
      const matched = guestConversations.find((c) => c.id === createdConversationId);
      expect(matched).toBeDefined();
      expect(matched?.lastMessage?.body).toBe("Hi host, does the property have fast Wi-Fi?");
    });

    it("retrieves existing conversation if re-contacting host", async () => {
      const result = await startConversation(
        testGuestId,
        testListingId,
        "Second message attempt"
      );

      expect(result.conversationId).toBe(createdConversationId);
    });

    it("allows host to view conversation details and messages", async () => {
      const details = await getConversationDetails(testHostId, createdConversationId!);
      expect(details.conversation.id).toBe(createdConversationId);
      expect(details.messages.length).toBeGreaterThanOrEqual(1);
    });

    it("STRICT ISOLATION: Rejects unrelated user from accessing conversation details", async () => {
      await expect(
        getConversationDetails(unrelatedUserId, createdConversationId!)
      ).rejects.toThrow(MessagingError);
    });

    it("STRICT ISOLATION: Rejects unrelated user from sending a message into the conversation", async () => {
      await expect(
        appendMessage(unrelatedUserId, createdConversationId!, "I should not be able to send this message!")
      ).rejects.toThrow(MessagingError);
    });

    it("allows host to reply, sends message and records read receipts", async () => {
      const reply = await appendMessage(
        testHostId,
        createdConversationId!,
        "Yes, we have 500 Mbps fiber internet!"
      );

      expect(reply.senderId).toBe(testHostId);
      expect(reply.body).toBe("Yes, we have 500 Mbps fiber internet!");

      // Guest marks conversation as read without throwing
      await expect(markConversationAsRead(testGuestId, createdConversationId!)).resolves.not.toThrow();
    });
  });
});
