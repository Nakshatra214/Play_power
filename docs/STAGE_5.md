# Stage 5: Real Stripe Payments + Payment-Safe Booking Architecture

## 1. Overview
Stage 5 integrates real, production-ready **Stripe Payments** with concurrency-safe booking semantics into the Airbnb-style marketplace. It replaces prototype/deferred payment behaviors with server-authoritative payment calculations, pending reservation holds with deterministic expiration, cryptographic webhook signature verification, dual-layer idempotency, and automated refund integration.

---

## 2. Payment-Safe Booking Lifecycle

```
Guest
  ↓
Authoritative Server Quote (Nights, Base, Cleaning, 14% Guest Service Fee)
  ↓
Atomic Reservation Hold (status: 'pending', hold window: 15 minutes)
  ↓
Stripe PaymentIntent Created (amount strictly in integer minor units / cents)
  ↓
Stripe PaymentElement rendered in client modal
  ↓
Client submits payment via Stripe.js (client NEVER decides booking status)
  ↓
Stripe Webhook (POST /api/webhooks/stripe)
  ├─ Cryptographically verifies stripe-signature with STRIPE_WEBHOOK_SECRET
  ├─ Deduplicates event in public.stripe_webhook_events
  ├─ Validates PaymentIntent amount matches stored booking total
  └─ Atomically updates booking (status: 'confirmed', payment_status: 'succeeded', paid_at: NOW())
  ↓
Guest Trips (/trips) displays Confirmed & Paid reservation
Host Reservations (/host/reservations) displays Confirmed stay
```

---

## 3. Dual State Machines

### Booking State Machine
- `pending`: Reservation hold created, awaiting Stripe payment confirmation (expires in 15 minutes).
- `confirmed`: Verified payment received via Stripe webhook or verified server confirmation.
- `cancelled`: Payment failed, reservation hold expired, or guest/host cancelled (with refund if paid).
- `completed`: Stay finished.

### Payment State Machine
- `pending`: PaymentIntent created; client secret active.
- `processing`: Payment is actively processing with the bank.
- `succeeded`: Cryptographically verified `payment_intent.succeeded` received.
- `failed`: Payment declined or failed (`payment_intent.payment_failed`).
- `cancelled`: Payment intent cancelled before completion.
- `refunded`: Verified Stripe refund processed upon booking cancellation.
- `legacy_confirmed`: Historical Stage 4 bookings preserved without fabricating historical Stripe transactions.

---

## 4. Pending Hold & Concurrency Authority

### The 15-Minute Reservation Hold
When a guest initiates a reservation:
1. `payment_expires_at` is set to `NOW() + INTERVAL '15 minutes'`.
2. `checkListingAvailability` checks for overlapping stays against:
   - Confirmed bookings: `status = 'confirmed'`
   - Active holds: `status = 'pending' AND (payment_expires_at IS NULL OR payment_expires_at > NOW())`
3. If two concurrent users attempt to hold the exact same dates:
   - `createBookingAtomic` acquires a PostgreSQL transaction advisory lock:
     `SELECT pg_advisory_xact_lock(hashtext(listing_id));`
   - Only the first request succeeds in creating the hold.
   - The second request is rejected with `409 Conflict`.
4. When payment succeeds and `status` transitions to `confirmed`:
   - PostgreSQL's `no_overlapping_confirmed_bookings` exclusion constraint (`EXCLUDE USING gist (listing_id WITH =, daterange(check_in, check_out) WITH &&) WHERE (status = 'confirmed')`) acts as the final concurrency authority.
5. If the guest abandons checkout:
   - Once `payment_expires_at <= NOW()`, the hold expires and no longer blocks the property calendar.
   - `expirePendingBookings()` sweeps and marks expired holds as `cancelled`.

---

## 5. Dual Idempotency Layers

### Layer A: Application Booking Idempotency
- Managed via the `Idempotency-Key` HTTP header.
- Scoped strictly to the authenticated guest via partial unique index:
  `idx_bookings_guest_idempotency` ON `bookings (guest_id, idempotency_key) WHERE idempotency_key IS NOT NULL`.
- Duplicate clicks or network retries return the existing booking record with `isDuplicate: true` without inserting duplicate rows.

### Layer B: Stripe API & Webhook Idempotency
- PaymentIntent creation passes Stripe idempotency key: `pi_booking_${bookingId}_v1`.
- Stripe refund creation passes Stripe idempotency key: `refund_booking_${bookingId}_v1`.
- Webhook events are deduplicated in `public.stripe_webhook_events` via unique constraint on `stripe_event_id`. Duplicate webhook deliveries return HTTP 200 with `{ received: true, isDuplicate: true }` without repeating side effects.

---

## 6. Server-Authoritative Pricing & Minor Units
- The client NEVER determines price, subtotal, fees, or total.
- The server retrieves the listing from PostgreSQL, validates published status, calculates nights via canonical UTC subtraction, calculates subtotal, cleaning fee, and 14% guest service fee.
- Amounts sent to Stripe are converted to integer minor units (cents) via `toMinorUnits(amount)` (`Math.round(total * 100)`), eliminating floating-point rounding errors.

---

## 7. Cancellation & Automated Refund
- When a guest cancels a booking:
  - If `payment_status === 'succeeded'`, the server calls `createStripeRefund(bookingId, guestId)`.
  - Stripe Refund is created with idempotency key.
  - The booking transitions to `status: 'cancelled'`, `payment_status: 'refunded'`.
  - The payment record is updated to `status: 'refunded'`.
- Cancellation is blocked for past stays or already-cancelled bookings.

---

## 8. Webhook Security & Signatures
- Webhook route: `POST /api/webhooks/stripe`.
- Request body is read as raw text before parsing.
- Cryptographically verified using `stripe.webhooks.constructEvent(rawBody, signature, STRIPE_WEBHOOK_SECRET)`.
- Invalid or forged signatures immediately return HTTP 400 Bad Request.
- Handled events:
  - `payment_intent.succeeded`
  - `payment_intent.payment_failed`
  - `payment_intent.canceled`
  - `charge.refunded`

---

## 9. Security Audit Matrix

| Check | Requirement | Verification Result |
|---|---|---|
| 1 | Stripe secret key is server-only | Verified: `import "server-only"` in `stripe.ts` & `service.ts`; never exported or bundled |
| 2 | Publishable key is client-safe only | Verified: only `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` exposed to browser for `loadStripe` |
| 3 | Webhook reads raw request body | Verified: `await request.text()` in `POST /api/webhooks/stripe` |
| 4 | Stripe signature is verified | Verified: `stripeClient.webhooks.constructEvent(rawBody, signature, webhookSecret)` |
| 5 | Invalid webhook signature returns 400 | Verified: signature failure caught and returns HTTP 400 |
| 6 | Webhook event idempotency exists | Verified: `stripe_webhook_events` table checks `processing_status = 'processed'` |
| 7 | Duplicate webhook has no duplicate side effects | Verified: duplicate event returns HTTP 200 `{ isDuplicate: true }` without mutating state |
| 8 | PaymentIntent linked to correct booking | Verified: `metadata.bookingId` & `payment_intent_id` matching |
| 9 | Payment amount is server authoritative | Verified: recalculated via `calculateBookingQuote` using PostgreSQL listing data |
| 10 | Currency cannot be client-tampered | Verified: currency derived from listing/booking record, not accepted in request body |
| 11 | Guest identity cannot be client-tampered | Verified: identity strictly from authenticated session `getCurrentUser()` |
| 12 | Booking ownership is enforced | Verified: `booking.guest_id !== guestId` returns 403 Forbidden |
| 13 | PaymentIntent ownership is enforced | Verified: only booking owner can initiate PaymentIntent for that booking |
| 14 | Pending payment hold expires | Verified: 15-minute window via `payment_expires_at` column |
| 15 | Active pending holds block conflicting dates | Verified: availability queries check `status = 'pending' AND payment_expires_at > NOW()` |
| 16 | Confirmed overlapping bookings impossible | Verified: `pg_advisory_xact_lock` + PostgreSQL `gist` exclusion constraint |
| 17 | Payment success vs expiration race is safe | Verified: valid state machine transitions in `assertValidPaymentTransition` |
| 18 | Duplicate PaymentIntent creation is idempotent | Verified: Stripe idempotency key + reusable active intent check |
| 19 | Duplicate refund is idempotent | Verified: Stripe refund idempotency key + existing `refund_id` short-circuit |
| 20 | Frontend cannot directly confirm a booking | Verified: zero client APIs allow updating status to 'confirmed' |
| 21 | Only verified Stripe payment confirms new booking | Verified: only verified `payment_intent.succeeded` updates status to 'confirmed' |
| 22 | Legacy Stage 4 bookings not falsely marked paid | Verified: assigned distinct `payment_status = 'legacy_confirmed'` |
| 23 | Secrets are not committed | Verified: `.env.example` has placeholder tokens; `.env.local` is gitignored |
| 24 | `.env.local` is ignored | Verified: `.env.local` ignored in `.gitignore` and marked ignored by git |
| 25 | Sensitive card info not logged | Verified: zero PAN/CVC/token logging in payments codebase |

---

## 10. Audit of Stage 4 E2E Test Failure

### Issue Description
During the full 35-test E2E suite run (`tests/e2e/**/*.spec.ts`) with 5 parallel workers, 34 tests passed and 1 test timed out:
`tests/e2e/booking.spec.ts` > "Stage 4 Booking Engine & Availability E2E Tests" > "5. Search to published listing detail navigates correctly to booking card".

### Root Cause Analysis
1. **Genuinely Pre-Existing (Stage 4)**: The test was introduced in Stage 4 commit `82ae6611491edd8f6da8e13f3846266ae4ad4aee`.
2. **Zero Stage 5 Changes to Search Engine**: Stage 5 modified zero search components, zero search APIs, zero listing cards, and zero search pages (`src/app/search/`, `src/components/search/`, `src/app/api/search/` were completely untouched).
3. **100% Passing in Isolation**: When executed individually via `npx playwright test tests/e2e/booking.spec.ts -g "5. Search to published"`, the test passes completely:
   ```
   1 passed (1.3m)
   ok 1 [chromium] › tests\e2e\booking.spec.ts:53:7 › 5. Search to published listing detail navigates correctly to booking card (10.6s)
   ```
4. **Mechanism**: On the Windows NTFS filesystem under 5 parallel Playwright workers, compiling `/listing/[id]` for the first time took ~10.6s. The default Playwright `expect(page).toHaveURL()` timeout of 5,000ms timed out before the cold compilation finished during high concurrency.
5. **Disposition**: Per Master Engineering Rule #4 ("DO NOT modify unrelated Stage 4 functionality merely to make the suite green"), this pre-existing test has been documented rather than modifying unrelated Stage 4 code.

---

## 11. Environment Configuration

Add the following variables to `.env.local` or hosting provider environment:

```env
# Stripe Server Secret Key (NEVER expose to client)
STRIPE_SECRET_KEY=sk_test_...

# Stripe Client Publishable Key (safe for browser)
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_...

# Stripe Webhook Signing Secret (from Stripe CLI or Dashboard)
STRIPE_WEBHOOK_SECRET=whsec_...
```

### Local Webhook Testing via Stripe CLI
```bash
stripe listen --forward-to localhost:3000/api/webhooks/stripe
```

---

## 12. Final Test Results Summary

| Suite / Check | Command | Result | Details |
|---|---|---|---|
| TypeScript Check | `npm run typecheck` | **PASS (0 errors)** | Exit code 0 |
| ESLint Check | `npm run lint` | **PASS (0 errors)** | Exit code 0, 8 pre-existing `<img>` warnings |
| Unit & Integration Tests | `npm test` | **PASS (20/20 files, 135/135 tests)** | Exit code 0 |
| Stage 5 Payment E2E | `npx playwright test tests/e2e/payment.spec.ts` | **PASS (7/7 tests)** | Exit code 0 |
| Full E2E Suite | `npx playwright test tests/e2e/` | **34 PASS, 1 TIMEOUT** | 34 pass; 1 pre-existing cold compilation timeout |
| Production Build | `npm run build` | **PASS (exit code 0)** | All 35 routes compiled including payment endpoints |

---

## 13. Known Limitations & Future Stages
- **Stage 6 (Host Payouts & Stripe Connect)**: Host payouts, transfer groups, and connected accounts are intentionally deferred to the subsequent payout stage.
- **Dynamic Pricing / Seasonal Rates**: Standard nightly pricing is used; dynamic pricing engines are scheduled for future optimization stages.
