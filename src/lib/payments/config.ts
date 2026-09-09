/**
 * Stripe Payment & Inventory Hold Configuration
 *
 * Master Engineering Rules:
 * - All hold windows and tolerances must be explicit and centralized.
 * - No hardcoded magic values throughout the codebase.
 */

export const PAYMENT_HOLD_DURATION_MINUTES = 15;
export const PAYMENT_HOLD_DURATION_MS = PAYMENT_HOLD_DURATION_MINUTES * 60 * 1000;
export const DEFAULT_CURRENCY = "USD";
export const SUPPORTED_CURRENCIES = ["USD"] as const;
export type SupportedCurrency = (typeof SUPPORTED_CURRENCIES)[number];
