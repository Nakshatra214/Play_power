# Stage Verification Matrix (Stages 0–7)

| Stage | Claimed | Source | Runtime | Tests | Status |
|---|---|---|---|---|---|
| **Stage 0: Security & Data Foundation** | COMPLETE | Database schema contains PostgreSQL tables, constraints, types, and automated triggers. | Supabase PostgreSQL live connection verified (latency: 849ms, direct catalog inspect successful). | 5 smoke E2E tests, direct db ping verified. | **PASS** |
| **Stage 1: Authentication & Security** | COMPLETE | Supabase Auth integrated with SSR cookie sessions (`@supabase/ssr`), route protection in middleware. | Auth cookies checked, session extraction authoritative, unauthenticated requests rejected with 401. | `auth-api.test.ts` (5 tests), `auth.test.ts` (6 tests), `auth.spec.ts` (5 E2E tests) passing. | **PASS** |
| **Stage 2: Search & Discovery** | COMPLETE | `/api/search` with capacity, price range, property type, amenities AND semantics, pagination, and SQL injection sanitization. | Search endpoint responds with verified DB listings, date filtering is display-only. | `search-api.test.ts` (10 tests), `search-schema.test.ts` (9 tests), `search.spec.ts` (8 E2E tests) passing. | **PASS** |
| **Stage 3: Host Experience & Listing Management** | COMPLETE | Onboarding (`/become-host`), draft creation, photo management, amenities attachment, publish/archive lifecycle. | Host role enforced server-side, unauthenticated/cross-host edits rejected with 401/403. | `host-api.test.ts` (10 tests), `host-schemas.test.ts` (15 tests), `host.spec.ts` (5 E2E tests) passing. | **PASS** |
| **Stage 4: Booking Engine & Availability** | COMPLETE | Server-authoritative date validation, quote calculation, atomic booking creation with advisory transaction locks and GiST exclusion constraint (`no_overlapping_confirmed_bookings`). | PostgreSQL GiST exclusion constraint verified in catalog; concurrent overlapping booking requests safely allow exactly 1 success and 1 conflict (409). | `booking-api.test.ts` (11 tests), `booking-concurrency.test.ts` (3 tests), `booking.spec.ts` (5 E2E tests) passing. | **PASS** |
| **Stage 5: Stripe Payments & Webhooks** | COMPLETE | PaymentIntent creation, metadata binding, Stripe webhook signature verification, event deduplication in `stripe_webhook_events`, refund lifecycle. | Stripe Test environment active. Webhook rejected on invalid signature (400). Unauthenticated payment intent creation rejected (401). | `stripe-service.test.ts` (6 tests), `stripe-webhook.test.ts` (6 tests), `payment.spec.ts` (7 E2E tests) passing. | **PARTIAL** (Live Stripe webhook requires production endpoint & webhook secret; test mode fully verified) |
| **Stage 6: Profiles, Wishlist, Reviews, Messaging & Notifications** | COMPLETE | Profile management, avatar upload (scoped by user ID), wishlist deduplication, verified-stay reviews, messaging threads, and in-app notifications. | Wishlist unique constraint, review eligibility checks (requires completed stay), participant authorization on messages verified. Realtime verified as **Polling Only** (8s for messages, 30s for notifications). | `profile-api.test.ts` (8 tests), `wishlist-api.test.ts` (7 tests), `reviews-eligibility.test.ts` (9 tests), `messaging-api.test.ts` (8 tests), `notifications-api.test.ts` (8 tests), `community.spec.ts` (6 E2E tests) passing. | **PARTIAL** (Realtime is Polling Only, not WebSocket channels) |
| **Stage 7: Admin, Moderation, Abuse Reporting & Hardening** | COMPLETE | Role enforcement (`requireAdmin`), listing suspension, review hiding, user suspension, audit log append-only ledger with sensitive field scrubbing. | Admin routes redirect unauthenticated users, audit logs scrub credentials, role escalation blocked by PostgreSQL trigger `trg_prevent_role_escalation`. Rate limiting uses in-memory fallback without Upstash. | `admin-api.test.ts` (13 tests), `reports-api.test.ts` (6 tests), `stage7-concurrency.test.ts` (3 tests), `admin.spec.ts` (7 E2E tests) passing. | **PARTIAL** (Distributed rate limiting requires Upstash credentials; single-node in-memory active) |

---

## Detailed Stage Analysis

### Stage 0: Security & Data Foundation
- **Database Connection**: PostgreSQL connection verified via `postgres` package and `@supabase/supabase-js`.
- **System Catalogs**: Inspected `pg_class`, `pg_policies`, `pg_constraint`, `pg_indexes`, and `information_schema.triggers`.
- **Status**: **PASS**

### Stage 1: Authentication & Security
- **Server Authority**: User identity resolved solely via `getCurrentUser()` calling Supabase Auth server SDK.
- **Client Override Rejection**: Client-supplied `user_id` / `guest_id` in request payloads are ignored in favor of the authenticated session token.
- **Middleware Protection**: `src/middleware.ts` guards `/account`, `/trips`, `/host`, `/profile`, `/admin`, `/messages`, `/wishlist`, redirecting anonymous users to `/login?returnUrl=...`.
- **Status**: **PASS**

### Stage 2: Search & Discovery
- **Availability Semantics**: Date filtering in `/api/search` is display-only/calendar-passed; atomic availability checks occur on listing details and quote calculations.
- **Sanitization**: SQL string concatenation is not used; Supabase client query builder with character stripping prevents injection.
- **Status**: **PASS**

### Stage 3: Host Experience & Listing Management
- **Role Boundary**: Only users with `host` or `admin` roles can create or modify listings.
- **Draft Privacy**: Only published, non-deleted listings are readable by anonymous users (`Published listings are publicly readable` RLS policy).
- **Status**: **PASS**

### Stage 4: Booking Engine & Availability
- **Exclusion Constraint**: `no_overlapping_confirmed_bookings` constraint (`EXCLUDE USING gist (listing_id WITH =, daterange(check_in, check_out) WITH &&) WHERE (status = 'confirmed')`) physically prevents double bookings at the PostgreSQL storage engine level.
- **Idempotency**: Unique partial index on `(guest_id, idempotency_key)` prevents duplicate submissions.
- **Concurrency**: Verified via integration test where simultaneous overlapping booking requests for two distinct guests resulted in exactly 1 confirmed hold and 1 safe HTTP 409 Conflict.
- **Status**: **PASS**

### Stage 5: Stripe Payments
- **State Flow**: Authoritative quote calculated on server -> PaymentIntent created -> Stripe webhook constructs event -> DB confirmation recorded.
- **Demo Payment Gate**: `/api/payments/demo-confirm` has been hardened to reject requests when `NODE_ENV === "production"` unless `ALLOW_DEMO_PAYMENTS === "true"`.
- **Status**: **PARTIAL** (Stripe Test API key active; Live Stripe mode requires live keys and webhook deployment).

### Stage 6: Profiles, Wishlist, Reviews, Messaging & Notifications
- **Reviews**: Guest must have a completed booking to review (`reviews_booking_id_key` enforces 1 review per booking; RLS checks `status = 'completed'`).
- **Realtime**: Verified as **Polling only** (8-second message thread polling, 30-second notification polling). Realtime WebSockets are not active.
- **Status**: **PARTIAL** (Functional via polling; claimed Supabase Realtime channel architecture is absent).

### Stage 7: Admin, Moderation, Abuse Reporting & Hardening
- **RBAC**: Administrative routes require `profile.role === 'admin'`. Anonymous or non-admin users receive 401/403.
- **Audit Scrubbing**: Passwords, tokens, Stripe secrets, cookies, card numbers are redacted with `[REDACTED]` prior to insertion.
- **Rate Limiting**: `MemoryRateLimiter` sliding window is functional for single instances; distributed Upstash Redis credentials are not configured in environment.
- **Status**: **PARTIAL** (Distributed Redis not configured; in-memory fallback active).
