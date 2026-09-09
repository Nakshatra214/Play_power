import "server-only";
import Stripe from "stripe";

/**
 * Server-Only Stripe Client Factory
 *
 * Master Engineering Rules:
 * - Stripe secret key must NEVER reach browser/client code.
 * - Always isolate Stripe behind server modules.
 */

let stripeInstance: Stripe | null = null;

export function getStripeClient(): Stripe {
  if (stripeInstance) {
    return stripeInstance;
  }

  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) {
    throw new Error(
      "STRIPE_SECRET_KEY is not configured in the server environment. Stripe operations cannot proceed."
    );
  }

  stripeInstance = new Stripe(secretKey, {
    apiVersion: "2026-02-25.acacia" as any,
    appInfo: {
      name: "PlayPower Airbnb Marketplace",
      version: "1.0.0",
    },
  });

  return stripeInstance;
}

/**
 * Export default getter for convenience
 */
export const stripe = {
  get instance() {
    return getStripeClient();
  },
};
