-- Stage 5: Stripe Payments & Webhook Deduplication Foundation
-- Additive migration: preserve all existing tables, columns, constraints

-- 1. Add payment tracking columns to bookings table
ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS payment_status text DEFAULT 'pending' NOT NULL,
  ADD COLUMN IF NOT EXISTS payment_intent_id text,
  ADD COLUMN IF NOT EXISTS payment_expires_at timestamp with time zone,
  ADD COLUMN IF NOT EXISTS paid_at timestamp with time zone,
  ADD COLUMN IF NOT EXISTS payment_failure_reason text,
  ADD COLUMN IF NOT EXISTS cancelled_at timestamp with time zone,
  ADD COLUMN IF NOT EXISTS refund_id text;

-- 2. Create unique index for payment_intent_id (prevent duplicate booking attachments)
CREATE UNIQUE INDEX IF NOT EXISTS idx_bookings_payment_intent_id
  ON public.bookings (payment_intent_id)
  WHERE payment_intent_id IS NOT NULL;

-- 3. Create index on payment_expires_at for efficient cleanup / availability queries
CREATE INDEX IF NOT EXISTS idx_bookings_payment_expires_at
  ON public.bookings (payment_expires_at)
  WHERE status = 'pending';

-- 4. Create stripe_webhook_events table for webhook idempotency and event auditing
CREATE TABLE IF NOT EXISTS public.stripe_webhook_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  stripe_event_id text UNIQUE NOT NULL,
  event_type text NOT NULL,
  processed_at timestamp with time zone DEFAULT now() NOT NULL,
  processing_status text NOT NULL,
  error_message text,
  booking_id uuid REFERENCES public.bookings(id) ON DELETE SET NULL,
  payment_intent_id text,
  payload jsonb,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_stripe_webhook_events_stripe_id
  ON public.stripe_webhook_events (stripe_event_id);

CREATE INDEX IF NOT EXISTS idx_stripe_webhook_events_pi_id
  ON public.stripe_webhook_events (payment_intent_id);

-- 5. Mark legacy Stage 4 confirmed/completed bookings with payment_status = 'legacy_confirmed'
UPDATE public.bookings
SET payment_status = 'legacy_confirmed'
WHERE (status = 'confirmed' OR status = 'completed')
  AND payment_intent_id IS NULL;
