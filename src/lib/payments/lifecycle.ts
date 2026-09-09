/**
 * Payment Lifecycle & State Machine
 *
 * Master Engineering Rules:
 * - Explicit payment states with strictly validated state transitions.
 * - Refunds are only possible on verified 'succeeded' payments.
 * - Never create arbitrary client-driven state transitions.
 */

export type PaymentStatus =
  | "pending"
  | "processing"
  | "succeeded"
  | "failed"
  | "cancelled"
  | "refunded"
  | "legacy_confirmed";

const ALLOWED_PAYMENT_TRANSITIONS: Record<PaymentStatus, readonly PaymentStatus[]> = {
  pending: ["processing", "succeeded", "failed", "cancelled"],
  processing: ["succeeded", "failed", "cancelled"],
  succeeded: ["refunded"],
  failed: [],
  cancelled: [],
  refunded: [],
  legacy_confirmed: ["refunded", "cancelled"],
};

export function canTransitionPayment(
  currentStatus: PaymentStatus,
  targetStatus: PaymentStatus
): boolean {
  if (currentStatus === targetStatus) return true; // Idempotent same-state
  const allowed = ALLOWED_PAYMENT_TRANSITIONS[currentStatus];
  return allowed ? allowed.includes(targetStatus) : false;
}

export function assertValidPaymentTransition(
  currentStatus: PaymentStatus,
  targetStatus: PaymentStatus
): void {
  if (!canTransitionPayment(currentStatus, targetStatus)) {
    throw new Error(
      `Illegal payment status transition from '${currentStatus}' to '${targetStatus}'.`
    );
  }
}

export function isRefundEligible(
  bookingStatus: string,
  paymentStatus: PaymentStatus
): boolean {
  return (
    (bookingStatus === "confirmed" || bookingStatus === "completed") &&
    (paymentStatus === "succeeded" || paymentStatus === "legacy_confirmed")
  );
}
