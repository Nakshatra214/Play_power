import { describe, it, expect } from "vitest";
import {
  createConversationSchema,
  sendMessageSchema,
} from "@/lib/validation/schemas";

describe("Stage 6 Unit Tests: Messaging Validation Schemas", () => {
  const validListingId = "11111111-1111-4111-8111-111111111111";

  describe("createConversationSchema", () => {
    it("validates valid new conversation request", () => {
      const payload = {
        listingId: validListingId,
        initialMessage: "Hello, is early check-in possible on Friday?",
      };

      const result = createConversationSchema.safeParse(payload);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.listingId).toBe(validListingId);
        expect(result.data.initialMessage).toBe("Hello, is early check-in possible on Friday?");
      }
    });

    it("rejects empty initial message", () => {
      const payload = {
        listingId: validListingId,
        initialMessage: "",
      };

      const result = createConversationSchema.safeParse(payload);
      expect(result.success).toBe(false);
    });

    it("rejects invalid UUID listingId", () => {
      const payload = {
        listingId: "invalid-uuid",
        initialMessage: "Hi there",
      };

      const result = createConversationSchema.safeParse(payload);
      expect(result.success).toBe(false);
    });

    it("rejects initial message exceeding 2000 characters", () => {
      const payload = {
        listingId: validListingId,
        initialMessage: "A".repeat(2001),
      };

      const result = createConversationSchema.safeParse(payload);
      expect(result.success).toBe(false);
    });

    it("strips client-injected sender_id or guest_id tampering attempts", () => {
      const payload = {
        listingId: validListingId,
        initialMessage: "Hi",
        sender_id: "fake-sender-id",
        guest_id: "fake-guest-id",
        host_id: "fake-host-id",
      };

      const result = createConversationSchema.safeParse(payload);
      expect(result.success).toBe(true);
      if (result.success) {
        expect((result.data as Record<string, unknown>).sender_id).toBeUndefined();
        expect((result.data as Record<string, unknown>).guest_id).toBeUndefined();
        expect((result.data as Record<string, unknown>).host_id).toBeUndefined();
      }
    });
  });

  describe("sendMessageSchema", () => {
    it("validates valid message body", () => {
      const payload = {
        body: "Thanks for the quick reply!",
      };

      const result = sendMessageSchema.safeParse(payload);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.body).toBe("Thanks for the quick reply!");
      }
    });

    it("rejects empty message body", () => {
      const payload = {
        body: "",
      };

      const result = sendMessageSchema.safeParse(payload);
      expect(result.success).toBe(false);
    });

    it("rejects message body exceeding 2000 characters", () => {
      const payload = {
        body: "x".repeat(2001),
      };

      const result = sendMessageSchema.safeParse(payload);
      expect(result.success).toBe(false);
    });
  });
});
