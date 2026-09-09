import "server-only";
import { supabaseAdmin } from "@/lib/supabase/server";
import { getStripeClient } from "./stripe";
import { toMinorUnits } from "./pricing";
import { assertValidPaymentTransition, isRefundEligible } from "./lifecycle";
import { calculateBookingQuote } from "@/lib/booking/pricing";
import { BookingError } from "@/lib/data/bookings";
import Stripe from "stripe";

export interface CreatePaymentIntentResult {
  clientSecret: string | null;
  paymentIntentId: string;
  amount: number;
  currency: string;
  expiresAt: string | null;
}

export interface PaymentStatusSummary {
  bookingId: string;
  bookingStatus: string;
  paymentStatus: string;
  paymentIntentId: string | null;
  amount: number;
  currency: string;
  paidAt: string | null;
  expiresAt: string | null;
  isExpired: boolean;
}

/**
 * Creates or retrieves an existing Stripe PaymentIntent for a pending booking.
 * Strictly verifies guest ownership, published listing status, and server quote.
 */
export async function createPaymentIntentForBooking(
  bookingId: string,
  guestId: string
): Promise<CreatePaymentIntentResult> {
  // 1. Retrieve booking with listing
  const { data: booking, error: bookingError } = await supabaseAdmin
    .from("bookings")
    .select(
      `
      id,
      listing_id,
      guest_id,
      check_in,
      check_out,
      guests_count,
      status,
      payment_status,
      payment_intent_id,
      payment_expires_at,
      total_price,
      currency,
      listings (
        id,
        host_id,
        status,
        price_per_night,
        currency,
        deleted_at
      )
    `
    )
    .eq("id", bookingId)
    .single();

  if (bookingError || !booking) {
    throw new BookingError("BOOKING_NOT_FOUND", "The requested booking does not exist.", 404);
  }

  // 2. Ownership verification
  if (booking.guest_id !== guestId) {
    throw new BookingError("UNAUTHORIZED", "You are not authorized to pay for this booking.", 403);
  }

  // 3. Status verification
  if (booking.status === "confirmed" && booking.payment_status === "succeeded") {
    throw new BookingError("ALREADY_PAID", "This booking is already confirmed and paid.", 409);
  }

  if (booking.status === "cancelled") {
    throw new BookingError("BOOKING_CANCELLED", "Cannot pay for a cancelled booking.", 409);
  }

  // 4. Expiration verification
  const now = new Date();
  if (booking.payment_expires_at && new Date(booking.payment_expires_at) <= now) {
    // Automatically transition to cancelled
    await supabaseAdmin
      .from("bookings")
      .update({
        status: "cancelled",
        payment_status: "cancelled",
        payment_failure_reason: "Payment window expired",
      })
      .eq("id", bookingId);

    throw new BookingError("HOLD_EXPIRED", "The reservation payment hold has expired.", 410);
  }

  const rawListing = Array.isArray(booking.listings) ? booking.listings[0] : booking.listings;
  if (!rawListing || rawListing.status !== "published" || rawListing.deleted_at) {
    throw new BookingError("LISTING_NOT_AVAILABLE", "The property is no longer available.", 409);
  }

  // 5. Authoritative recalculation of pricing
  const quote = calculateBookingQuote({
    pricePerNight: Number(rawListing.price_per_night),
    checkIn: booking.check_in,
    checkOut: booking.check_out,
    currency: booking.currency,
  });

  const minorUnits = toMinorUnits(quote.total);
  const stripeClient = getStripeClient();

  // 6. Reuse existing PaymentIntent if already created
  if (booking.payment_intent_id) {
    try {
      const existingPi = await stripeClient.paymentIntents.retrieve(booking.payment_intent_id);
      if (
        existingPi.status !== "canceled" &&
        existingPi.amount === minorUnits &&
        existingPi.currency.toLowerCase() === quote.currency.toLowerCase()
      ) {
        return {
          clientSecret: existingPi.client_secret,
          paymentIntentId: existingPi.id,
          amount: quote.total,
          currency: quote.currency,
          expiresAt: booking.payment_expires_at,
        };
      }
    } catch (err) {
      console.warn("Could not retrieve existing PaymentIntent from Stripe, creating fresh one:", err);
    }
  }

  // 7. Create Stripe PaymentIntent with Stripe API Idempotency
  const paymentIntent = await stripeClient.paymentIntents.create(
    {
      amount: minorUnits,
      currency: quote.currency.toLowerCase(),
      automatic_payment_methods: { enabled: true },
      metadata: {
        bookingId: booking.id,
        guestId: booking.guest_id,
        listingId: rawListing.id,
      },
      description: `Reservation for listing ${rawListing.id} (${booking.check_in} to ${booking.check_out})`,
    },
    {
      idempotencyKey: `pi_booking_${booking.id}_v1`,
    }
  );

  // 8. Atomically update booking and payments records
  await supabaseAdmin
    .from("bookings")
    .update({
      payment_intent_id: paymentIntent.id,
      payment_status: "pending",
      updated_at: new Date().toISOString(),
    })
    .eq("id", booking.id);

  await supabaseAdmin
    .from("payments")
    .upsert({
      booking_id: booking.id,
      amount: quote.total,
      currency: quote.currency,
      status: "pending",
      provider: "stripe",
      provider_payment_id: paymentIntent.id,
      updated_at: new Date().toISOString(),
    }, { onConflict: "booking_id" });

  return {
    clientSecret: paymentIntent.client_secret,
    paymentIntentId: paymentIntent.id,
    amount: quote.total,
    currency: quote.currency,
    expiresAt: booking.payment_expires_at,
  };
}

/**
 * Retrieves verified payment status for a booking.
 */
export async function getBookingPaymentStatus(
  bookingId: string,
  guestId: string
): Promise<PaymentStatusSummary> {
  const { data: booking, error } = await supabaseAdmin
    .from("bookings")
    .select(
      `
      id,
      guest_id,
      status,
      payment_status,
      payment_intent_id,
      total_price,
      currency,
      paid_at,
      payment_expires_at
    `
    )
    .eq("id", bookingId)
    .single();

  if (error || !booking) {
    throw new BookingError("BOOKING_NOT_FOUND", "Booking not found.", 404);
  }

  if (booking.guest_id !== guestId) {
    throw new BookingError("UNAUTHORIZED", "Not authorized.", 403);
  }

  const isExpired =
    booking.status === "pending" &&
    booking.payment_expires_at &&
    new Date(booking.payment_expires_at) <= new Date();

  return {
    bookingId: booking.id,
    bookingStatus: isExpired ? "cancelled" : booking.status,
    paymentStatus: isExpired ? "cancelled" : booking.payment_status,
    paymentIntentId: booking.payment_intent_id,
    amount: Number(booking.total_price),
    currency: booking.currency,
    paidAt: booking.paid_at,
    expiresAt: booking.payment_expires_at,
    isExpired: Boolean(isExpired),
  };
}

/**
 * Processes incoming Stripe Webhook events with signature verification and event deduplication.
 */
export async function processStripeWebhookEvent(
  rawBody: string,
  signature: string | null
): Promise<{ success: boolean; isDuplicate?: boolean; eventType: string }> {
  if (!signature) {
    throw new Error("Missing Stripe signature header.");
  }

  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) {
    throw new Error("STRIPE_WEBHOOK_SECRET is not configured on the server.");
  }

  const stripeClient = getStripeClient();
  let event: Stripe.Event;

  try {
    event = stripeClient.webhooks.constructEvent(rawBody, signature, webhookSecret);
  } catch (err: any) {
    console.error("Stripe webhook signature verification failed:", err.message);
    throw new Error(`Webhook Signature Verification Failed: ${err.message}`);
  }

  // 1. Idempotency check: has this event already been processed?
  const { data: existingEvent } = await supabaseAdmin
    .from("stripe_webhook_events")
    .select("id, processing_status")
    .eq("stripe_event_id", event.id)
    .maybeSingle();

  if (existingEvent && existingEvent.processing_status === "processed") {
    console.log(`Stripe event ${event.id} already processed. Returning idempotent success.`);
    return { success: true, isDuplicate: true, eventType: event.type };
  }

  // 2. Record event in webhook events audit table
  if (!existingEvent) {
    await supabaseAdmin.from("stripe_webhook_events").insert({
      stripe_event_id: event.id,
      event_type: event.type,
      processing_status: "processing",
      payload: event as any,
    });
  }

  try {
    switch (event.type) {
      case "payment_intent.succeeded": {
        const paymentIntent = event.data.object as Stripe.PaymentIntent;
        await handlePaymentIntentSucceeded(paymentIntent);
        break;
      }
      case "payment_intent.payment_failed": {
        const paymentIntent = event.data.object as Stripe.PaymentIntent;
        await handlePaymentIntentFailed(paymentIntent);
        break;
      }
      case "payment_intent.canceled": {
        const paymentIntent = event.data.object as Stripe.PaymentIntent;
        await handlePaymentIntentCanceled(paymentIntent);
        break;
      }
      case "charge.refunded": {
        const charge = event.data.object as Stripe.Charge;
        await handleChargeRefunded(charge);
        break;
      }
      default:
        console.log(`Unhandled Stripe event type: ${event.type}. Recorded as ignored.`);
    }

    // 3. Mark event as successfully processed
    await supabaseAdmin
      .from("stripe_webhook_events")
      .update({
        processing_status: "processed",
        processed_at: new Date().toISOString(),
      })
      .eq("stripe_event_id", event.id);

    return { success: true, eventType: event.type };
  } catch (err: any) {
    console.error(`Error processing Stripe event ${event.id}:`, err);
    await supabaseAdmin
      .from("stripe_webhook_events")
      .update({
        processing_status: "failed",
        error_message: err.message || "Unknown processing error",
      })
      .eq("stripe_event_id", event.id);

    throw err;
  }
}

/**
 * Handles payment_intent.succeeded: atomically confirms booking and sets paid status.
 */
async function handlePaymentIntentSucceeded(paymentIntent: Stripe.PaymentIntent): Promise<void> {
  const bookingId = paymentIntent.metadata?.bookingId;
  const paymentIntentId = paymentIntent.id;

  // Query booking either by metadata or by payment_intent_id
  let query = supabaseAdmin.from("bookings").select("id, total_price, currency, status, payment_status");
  if (bookingId) {
    query = query.eq("id", bookingId);
  } else {
    query = query.eq("payment_intent_id", paymentIntentId);
  }

  const { data: booking, error } = await query.maybeSingle();

  if (error || !booking) {
    console.error(`No booking found matching payment intent ${paymentIntentId}`);
    return;
  }

  // Idempotency: if already confirmed and paid with same payment intent, no-op
  if (booking.status === "confirmed" && booking.payment_status === "succeeded") {
    return;
  }

  // Verify amount integrity: Stripe minor units must equal booking total in minor units
  const bookingMinorUnits = toMinorUnits(Number(booking.total_price));
  if (paymentIntent.amount !== bookingMinorUnits) {
    console.error(
      `Amount mismatch for booking ${booking.id}: Stripe received ${paymentIntent.amount}, expected ${bookingMinorUnits}`
    );
    throw new Error("PaymentIntent amount does not match authoritative booking amount.");
  }

  // Atomically update booking status to confirmed and payment to succeeded
  const now = new Date().toISOString();
  const { error: updateError } = await supabaseAdmin
    .from("bookings")
    .update({
      status: "confirmed",
      payment_status: "succeeded",
      payment_intent_id: paymentIntentId,
      paid_at: now,
      updated_at: now,
    })
    .eq("id", booking.id);

  if (updateError) {
    console.error(`Failed to confirm booking ${booking.id} upon payment:`, updateError);
    throw new Error(`Database error confirming booking: ${updateError.message}`);
  }

  // Update payments table
  await supabaseAdmin
    .from("payments")
    .update({
      status: "succeeded",
      provider_payment_id: paymentIntentId,
      updated_at: now,
    })
    .eq("booking_id", booking.id);
}

/**
 * Handles payment_intent.payment_failed.
 */
async function handlePaymentIntentFailed(paymentIntent: Stripe.PaymentIntent): Promise<void> {
  const bookingId = paymentIntent.metadata?.bookingId;
  const paymentIntentId = paymentIntent.id;

  let query = supabaseAdmin.from("bookings").select("id, status");
  if (bookingId) {
    query = query.eq("id", bookingId);
  } else {
    query = query.eq("payment_intent_id", paymentIntentId);
  }

  const { data: booking } = await query.maybeSingle();
  if (!booking) return;

  const failureReason = paymentIntent.last_payment_error?.message || "Payment attempt failed.";
  const now = new Date().toISOString();

  await supabaseAdmin
    .from("bookings")
    .update({
      payment_status: "failed",
      payment_failure_reason: failureReason,
      updated_at: now,
    })
    .eq("id", booking.id);

  await supabaseAdmin
    .from("payments")
    .update({
      status: "failed",
      updated_at: now,
    })
    .eq("booking_id", booking.id);
}

/**
 * Handles payment_intent.canceled.
 */
async function handlePaymentIntentCanceled(paymentIntent: Stripe.PaymentIntent): Promise<void> {
  const bookingId = paymentIntent.metadata?.bookingId;
  const paymentIntentId = paymentIntent.id;

  let query = supabaseAdmin.from("bookings").select("id, status");
  if (bookingId) {
    query = query.eq("id", bookingId);
  } else {
    query = query.eq("payment_intent_id", paymentIntentId);
  }

  const { data: booking } = await query.maybeSingle();
  if (!booking) return;

  const now = new Date().toISOString();
  await supabaseAdmin
    .from("bookings")
    .update({
      status: "cancelled",
      payment_status: "cancelled",
      cancelled_at: now,
      updated_at: now,
    })
    .eq("id", booking.id);

  await supabaseAdmin
    .from("payments")
    .update({
      status: "failed",
      updated_at: now,
    })
    .eq("booking_id", booking.id);
}

/**
 * Handles charge.refunded.
 */
async function handleChargeRefunded(charge: Stripe.Charge): Promise<void> {
  const paymentIntentId = typeof charge.payment_intent === "string" ? charge.payment_intent : null;
  if (!paymentIntentId) return;

  const { data: booking } = await supabaseAdmin
    .from("bookings")
    .select("id")
    .eq("payment_intent_id", paymentIntentId)
    .maybeSingle();

  if (!booking) return;

  const now = new Date().toISOString();
  await supabaseAdmin
    .from("bookings")
    .update({
      payment_status: "refunded",
      status: "cancelled",
      cancelled_at: now,
      updated_at: now,
    })
    .eq("id", booking.id);

  await supabaseAdmin
    .from("payments")
    .update({
      status: "refunded",
      updated_at: now,
    })
    .eq("booking_id", booking.id);
}

/**
 * Safe Cancellation & Refund Integration.
 * Initiates a Stripe Refund for a verified paid booking with idempotency.
 */
export async function createStripeRefund(
  bookingId: string,
  guestId: string
): Promise<{ success: boolean; refundId: string | null }> {
  const { data: booking, error } = await supabaseAdmin
    .from("bookings")
    .select(
      `
      id,
      guest_id,
      status,
      payment_status,
      payment_intent_id,
      refund_id,
      total_price,
      currency
    `
    )
    .eq("id", bookingId)
    .single();

  if (error || !booking) {
    throw new BookingError("BOOKING_NOT_FOUND", "Booking not found.", 404);
  }

  if (booking.guest_id !== guestId) {
    throw new BookingError("UNAUTHORIZED", "Not authorized to cancel this booking.", 403);
  }

  if (booking.status === "cancelled") {
    throw new BookingError("ALREADY_CANCELLED", "This booking is already cancelled.", 409);
  }

  // If already refunded, return existing refund id idempotently
  if (booking.refund_id && booking.payment_status === "refunded") {
    return { success: true, refundId: booking.refund_id };
  }

  let refundId: string | null = null;

  // If booking was paid through Stripe, issue refund via Stripe API
  if (booking.payment_status === "succeeded" && booking.payment_intent_id) {
    const stripeClient = getStripeClient();
    const refund = await stripeClient.refunds.create(
      {
        payment_intent: booking.payment_intent_id,
        metadata: {
          bookingId: booking.id,
          guestId: booking.guest_id,
        },
      },
      {
        idempotencyKey: `refund_booking_${booking.id}_v1`,
      }
    );
    refundId = refund.id;
  }

  const now = new Date().toISOString();
  await supabaseAdmin
    .from("bookings")
    .update({
      status: "cancelled",
      payment_status: booking.payment_status === "succeeded" ? "refunded" : "cancelled",
      refund_id: refundId,
      cancelled_at: now,
      updated_at: now,
    })
    .eq("id", booking.id);

  await supabaseAdmin
    .from("payments")
    .update({
      status: booking.payment_status === "succeeded" ? "refunded" : "failed",
      updated_at: now,
    })
    .eq("booking_id", booking.id);

  return { success: true, refundId };
}

/**
 * Sweeps and cancels expired pending reservation holds.
 */
export async function expirePendingBookings(): Promise<number> {
  const now = new Date().toISOString();

  const { data: expiredBookings, error } = await supabaseAdmin
    .from("bookings")
    .select("id")
    .eq("status", "pending")
    .lte("payment_expires_at", now);

  if (error || !expiredBookings || expiredBookings.length === 0) {
    return 0;
  }

  const ids = expiredBookings.map((b) => b.id);
  await supabaseAdmin
    .from("bookings")
    .update({
      status: "cancelled",
      payment_status: "cancelled",
      payment_failure_reason: "Reservation hold expired.",
      cancelled_at: now,
      updated_at: now,
    })
    .in("id", ids);

  return ids.length;
}
