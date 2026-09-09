/**
 * Payment Pricing & Monetary Integer Conversion
 *
 * Master Engineering Rules:
 * - Stripe amounts must always use integer minor units (e.g. cents).
 * - Never rely on floating-point arithmetic for persisted or transmitted monetary values.
 */

export function toMinorUnits(amount: number): number {
  if (typeof amount !== "number" || isNaN(amount) || !isFinite(amount)) {
    throw new Error(`Invalid monetary amount: ${amount}`);
  }
  if (amount <= 0) {
    throw new Error(`Payment amount must be greater than zero, received: ${amount}`);
  }
  // Convert dollars to cents with round to eliminate IEEE-754 precision inaccuracies
  return Math.round(amount * 100);
}

export function fromMinorUnits(cents: number): number {
  if (typeof cents !== "number" || isNaN(cents) || !isFinite(cents)) {
    throw new Error(`Invalid minor units amount: ${cents}`);
  }
  return Number((cents / 100).toFixed(2));
}
