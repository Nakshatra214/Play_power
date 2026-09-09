/**
 * Booking Lifecycle & State Machine Foundation
 * 
 * Master Engineering Rules:
 * - State transitions must be strictly enforced server-side.
 * - The client can NEVER submit an arbitrary status to force transition.
 * - Cancelled and completed are terminal states.
 */

export type BookingStatus = "pending" | "confirmed" | "cancelled" | "completed";

const ALLOWED_TRANSITIONS: Record<BookingStatus, readonly BookingStatus[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["cancelled", "completed"],
  cancelled: [],
  completed: [],
};

export function canTransitionBooking(
  currentStatus: BookingStatus,
  targetStatus: BookingStatus
): boolean {
  const allowed = ALLOWED_TRANSITIONS[currentStatus];
  return allowed ? allowed.includes(targetStatus) : false;
}

export function assertValidTransition(
  currentStatus: BookingStatus,
  targetStatus: BookingStatus
): void {
  if (!canTransitionBooking(currentStatus, targetStatus)) {
    throw new Error(
      `Illegal booking status transition from '${currentStatus}' to '${targetStatus}'.`
    );
  }
}

export function isCancellable(status: BookingStatus): boolean {
  return status === "pending" || status === "confirmed";
}
