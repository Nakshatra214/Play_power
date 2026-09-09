-- Migration: 0002_booking_idempotency.sql
-- Purpose: Add database-backed idempotency protection to bookings table

ALTER TABLE public.bookings
ADD COLUMN IF NOT EXISTS idempotency_key text;

CREATE UNIQUE INDEX IF NOT EXISTS idx_bookings_guest_idempotency
ON public.bookings (guest_id, idempotency_key)
WHERE (idempotency_key IS NOT NULL);
