import { describe, it, expect } from "vitest";
import {
  canTransitionBooking,
  assertValidTransition,
  isCancellable,
} from "@/lib/booking/lifecycle";

describe("Stage 4 Booking Lifecycle & State Machine", () => {
  it("allows valid transitions from pending", () => {
    expect(canTransitionBooking("pending", "confirmed")).toBe(true);
    expect(canTransitionBooking("pending", "cancelled")).toBe(true);
  });

  it("allows valid transitions from confirmed", () => {
    expect(canTransitionBooking("confirmed", "cancelled")).toBe(true);
    expect(canTransitionBooking("confirmed", "completed")).toBe(true);
  });

  it("prohibits illegal transition from cancelled to confirmed (cancelled is terminal)", () => {
    expect(canTransitionBooking("cancelled", "confirmed")).toBe(false);
    expect(() => assertValidTransition("cancelled", "confirmed")).toThrow(
      "Illegal booking status transition"
    );
  });

  it("prohibits illegal transition from completed to pending (completed is terminal)", () => {
    expect(canTransitionBooking("completed", "pending")).toBe(false);
    expect(() => assertValidTransition("completed", "pending")).toThrow(
      "Illegal booking status transition"
    );
  });

  it("prohibits client reverting confirmed booking back to pending", () => {
    expect(canTransitionBooking("confirmed", "pending")).toBe(false);
  });

  it("correctly evaluates cancellability", () => {
    expect(isCancellable("pending")).toBe(true);
    expect(isCancellable("confirmed")).toBe(true);
    expect(isCancellable("cancelled")).toBe(false);
    expect(isCancellable("completed")).toBe(false);
  });
});
