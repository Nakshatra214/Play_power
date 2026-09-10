import { describe, it, expect } from "vitest";
import {
  canTransitionPayment,
  assertValidPaymentTransition,
  isRefundEligible,
} from "@/lib/payments/lifecycle";
import { canTransitionBooking, assertValidTransition } from "@/lib/booking/lifecycle";

describe("Stage 5 Unit: Payment & Booking Dual Lifecycle State Machines", () => {
  describe("Payment State Machine", () => {
    it("allows valid forward transitions from pending", () => {
      expect(canTransitionPayment("pending", "processing")).toBe(true);
      expect(canTransitionPayment("pending", "succeeded")).toBe(true);
      expect(canTransitionPayment("pending", "failed")).toBe(true);
      expect(canTransitionPayment("pending", "cancelled")).toBe(true);
    });

    it("allows transitions from processing to terminal states", () => {
      expect(canTransitionPayment("processing", "succeeded")).toBe(true);
      expect(canTransitionPayment("processing", "failed")).toBe(true);
      expect(canTransitionPayment("processing", "cancelled")).toBe(true);
    });

    it("allows transition from succeeded to refunded", () => {
      expect(canTransitionPayment("succeeded", "refunded")).toBe(true);
    });

    it("permits idempotent same-state transitions", () => {
      expect(canTransitionPayment("pending", "pending")).toBe(true);
      expect(canTransitionPayment("succeeded", "succeeded")).toBe(true);
      expect(canTransitionPayment("failed", "failed")).toBe(true);
      expect(canTransitionPayment("refunded", "refunded")).toBe(true);
    });

    it("strictly rejects illegal backward transitions", () => {
      expect(canTransitionPayment("succeeded", "pending")).toBe(false);
      expect(canTransitionPayment("failed", "succeeded")).toBe(false);
      expect(canTransitionPayment("cancelled", "succeeded")).toBe(false);
      expect(canTransitionPayment("refunded", "succeeded")).toBe(false);
    });

    it("assertValidPaymentTransition throws on illegal state transition", () => {
      expect(() => assertValidPaymentTransition("failed", "succeeded")).toThrow(
        /Illegal payment status transition/i
      );
    });
  });

  describe("Booking & Payment Refund Eligibility", () => {
    it("approves refunds for confirmed bookings with succeeded payment", () => {
      expect(isRefundEligible("confirmed", "succeeded")).toBe(true);
      expect(isRefundEligible("completed", "succeeded")).toBe(true);
      expect(isRefundEligible("confirmed", "legacy_confirmed")).toBe(true);
    });

    it("rejects refunds for pending or failed payments", () => {
      expect(isRefundEligible("pending", "pending")).toBe(false);
      expect(isRefundEligible("confirmed", "failed")).toBe(false);
      expect(isRefundEligible("confirmed", "pending")).toBe(false);
      expect(isRefundEligible("cancelled", "succeeded")).toBe(false);
    });
  });

  describe("Booking Lifecycle Coordination", () => {
    it("allows pending booking to transition to confirmed upon payment success", () => {
      expect(canTransitionBooking("pending", "confirmed")).toBe(true);
    });

    it("allows pending booking to transition to cancelled upon payment failure/expiration", () => {
      expect(canTransitionBooking("pending", "cancelled")).toBe(true);
    });

    it("rejects transition from cancelled back to confirmed", () => {
      expect(canTransitionBooking("cancelled", "confirmed")).toBe(false);
      expect(() => assertValidTransition("cancelled", "confirmed")).toThrow(
        /Illegal booking status transition/i
      );
    });
  });
});
