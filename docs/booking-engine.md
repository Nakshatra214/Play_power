# Stage 4: Booking Engine & Availability Architecture

## 1. Overview
The Stage 4 Booking Engine transforms the marketplace from prototype booking interactions into an authoritative, concurrency-safe, database-backed reservation system.

All monetary values, availability constraints, stay dates, and user identities are **strictly authoritative on the server**. The client is never trusted for pricing, nights, status, or identity.

---

## 2. Booking Domain Model & Lifecycle

### Status States
The database schema (`public.bookings`) defines four canonical booking states (`booking_status` enum):
- `pending`: Reservation created pending payment or host approval.
- `confirmed`: Verified, active booking that blocks property calendar inventory.
- `cancelled`: Terminated booking. Returned to inventory. (Terminal state).
- `completed`: Successfully fulfilled stay. (Terminal state).

### State Transition Machine (`src/lib/booking/lifecycle.ts`)
```
[pending]   ──> [confirmed]  ──> [completed]
    │                 │
    └───> [cancelled] <┘
```
- **Allowed Transitions**:
  - `pending -> confirmed`
  - `pending -> cancelled`
  - `confirmed -> cancelled`
  - `confirmed -> completed`
- **Forbidden Transitions**:
  - `cancelled -> *` (Terminal)
  - `completed -> *` (Terminal)
  - `* -> pending` (Cannot revert)
  - Direct client status injection (e.g. sending `{ "status": "confirmed" }`) is strictly rejected.

---

## 3. Date Semantics & Half-Open Intervals

### Date-Only Semantics
Stay dates are represented as hotel-style calendar dates (`YYYY-MM-DD`). To prevent daylight saving time (DST) shifts and browser timezone variances from causing off-by-one errors:
- All stay calculations use UTC midnight timestamps (`Date.UTC(year, month - 1, day)`).
- A minimum stay of 1 night is enforced (`nights >= 1`).
- Same-day stays (`checkIn === checkOut`) and reversed dates (`checkOut <= checkIn`) are strictly rejected.
- Past dates (`checkIn < today`) are rejected server-side.

### Availability & Overlap Semantics: `[check_in, check_out)`
Availability uses half-open interval semantics:
- Check-in occurs in the afternoon; check-out occurs in the morning.
- Therefore, a guest checking out on **June 15** frees the listing for another guest checking in on **June 15**.
- **Allowed**:
  - Existing: `June 10` to `June 15`
  - New: `June 15` to `June 20`
- **Overlap Formula**:
  ```sql
  existing.check_in < requested.check_out AND existing.check_out > requested.check_in
  ```

---

## 4. PostgreSQL Concurrency Authority (Double-Booking Protection)

Application-level availability queries (`if (isAvailable) insert()`) are subject to race conditions under concurrent traffic. 

PostgreSQL acts as the **final concurrency authority** via a Generalized Search Tree (`GIST`) exclusion constraint on the `bookings` table:

```sql
ALTER TABLE public.bookings
  ADD CONSTRAINT no_overlapping_confirmed_bookings
  EXCLUDE USING gist (
    listing_id WITH =,
    daterange(check_in, check_out) WITH &&
  ) WHERE (status = 'confirmed'::booking_status);
```

### How It Works:
1. `daterange(check_in, check_out)` defaults to standard half-open intervals `[start, end)`.
2. The `&&` operator detects overlapping ranges for the same `listing_id`.
3. The partial clause `WHERE (status = 'confirmed')` guarantees that cancelled bookings release inventory immediately without database conflicts.
4. If concurrent requests A and B attempt to book overlapping dates simultaneously:
   - Exactly **ONE** transaction commits.
   - The competing transaction triggers a PostgreSQL exclusion error (`23P01`).
   - The server catches `23P01` and translates it into a standard `409 Conflict` HTTP response:
     ```json
     {
       "error": {
         "code": "BOOKING_CONFLICT",
         "message": "The requested dates are no longer available for this property."
       }
     }
     ```

---

## 5. Database-Backed Idempotency

To protect against double-click reservation submissions, network timeouts, and mobile retries:
- The client sends an `Idempotency-Key` header with reservation requests.
- The `bookings` table includes an additive `idempotency_key text` column backed by a partial unique index scoped to the authenticated guest:
  ```sql
  CREATE UNIQUE INDEX idx_bookings_guest_idempotency
  ON public.bookings (guest_id, idempotency_key)
  WHERE (idempotency_key IS NOT NULL);
  ```
- If a guest retries the request with the same idempotency key:
  - The server queries and returns the existing booking record (`HTTP 200 OK` with `isDuplicate: true`).
  - No duplicate database rows are created.
- The key is strictly scoped to `(guest_id, idempotency_key)`, preventing Guest A's key from colliding with or accessing Guest B's reservations.

---

## 6. Authoritative Server Pricing & Fees

The client is **never** authoritative for financial figures:
- `price_per_night` is queried directly from PostgreSQL (`listings` table).
- `nights = differenceInCalendarDays(checkOut, checkIn)`.
- `subtotal = price_per_night * nights`.
- `cleaning_fee`: pulled from listing settings (or defaults to $100).
- `service_fee`: standard marketplace guest fee (14% of subtotal: `Math.round(subtotal * 0.14)`).
- `total = subtotal + cleaning_fee + service_fee`.
- Currency matches the listing (`listing.currency`, default `USD`).

---

## 7. Security & Authorization Boundaries

1. **Authentication**: Identity is derived solely from the verified Supabase server session (`getCurrentUser()`). Client-supplied `guest_id` or `host_id` values are rejected or ignored.
2. **Guest Authorization**:
   - Guests can create bookings for themselves.
   - Guests can view their own trips (`/trips`, `/api/bookings`).
   - Guests can cancel their own bookings (`POST /api/bookings/[id]/cancel`).
   - Guests cannot view or cancel other users' bookings (returns `403 Forbidden` / `404 Not Found`).
3. **Host Authorization**:
   - Hosts can view reservations only for properties they own (`/host/reservations`, `/api/host/reservations`).
   - Hosts cannot view other hosts' reservations.
4. **Row-Level Security (RLS)**:
   - PostgreSQL RLS enforces tenant isolation on `public.bookings` for direct Supabase clients.
   - Server route handlers explicitly verify authorization prior to mutations.
5. **Rate Limiting**:
   - Mutations (`POST /api/bookings`, `POST /api/bookings/[id]/cancel`) are rate-limited to 10 requests/minute per user.
   - Informational endpoints (`POST /api/bookings/quote`, `GET /api/listings/[id]/availability`) are rate-limited to prevent calendar scraping.

---

## 8. Payment Boundary & Stage 5 Transition

> [!IMPORTANT]
> **No Mock Payments in Stage 4**:
> In accordance with Master Engineering Rules, Stripe payment processing and webhook reconciliation are strictly deferred to **Stage 5 (Payment Engine)**.
> 
> - Bookings in Stage 4 are stored with `status = 'confirmed'` to establish the availability and concurrency foundation.
> - No fake Stripe IDs, fake tokens, or fake payment callbacks are generated.
> - A user-facing notice on `/trips/[id]` clarifies: *"Payment collection deferred to payment stage. Your reservation is securely saved and protected in PostgreSQL."*
> 
> In Stage 5, the booking creation flow will introduce a `pending` payment intent state, with transition to `confirmed` triggered by verified Stripe webhook events.

---

## 9. Verification Summary
- **Unit Tests**: 100% coverage of date rules, price quotes, capacity checks, and lifecycle state machines.
- **Concurrency Integration Tests**: Proven PostgreSQL exclusion constraint enforcement (simultaneous overlapping requests allow exactly 1 to succeed).
- **Idempotency Integration Tests**: Proven database deduplication on identical key retries.
- **E2E Tests**: Playwright flows covering public booking panels, date selection, guest trips, and host reservations.
