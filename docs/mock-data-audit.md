# Stage 0: Mock & Demo Data Audit & Migration Strategy

## Executive Summary
This document provides a comprehensive audit of all mock, demo, fallback, and hardcoded data in the repository as required by **Stage 0** and the **Master Engineering Rules** (Rules 5, 6, 7, 9, 10, 17, 18, 36).

---

## 1. Inventory & Classification

| Artifact | Source Location | Classification | Production Risk | Migration Strategy |
| :--- | :--- | :--- | :--- | :--- |
| **`mockListing`** | `src/lib/mock-data.ts` | **Fallback & Unit Test Fixture** | High if used as silent fallback when database queries fail. | Retained in `tests/fixtures/listing.fixture.ts` for deterministic component unit testing. **Decoupled** from `src/lib/data/listing.ts` so live listing queries fail explicitly with standard HTTP/server error responses instead of masking DB outages. |
| **`bk-${Date.now()}` fake ID** | `src/app/api/bookings/route.ts` | **Fake Fallback API Response** | Critical: violates Rule 6 ("Do not create fake successful API responses") and Rule 19 ("All payment/booking confirmation must be based on verified provider/DB state"). | **Scheduled for deprecation in Stage 1/Booking Pipeline**. The booking route must reject unauthenticated requests with 401, prevent date collisions with 409, and fail with 500 on database error rather than returning fake confirmation. |
| **Arbitrary Host / Guest ID (`limit(1)`)** | `src/app/api/bookings/route.ts` | **Temporary Demo Data** | Critical: violates Rule 8 ("Do not use random IDs or arbitrary users") and Rule 11 ("Identity MUST come from authenticated server session"). | Replace with authenticated Supabase session (`auth.uid()`) verified server-side. |
| **Hardcoded Fees ($250 cleaning, $95 service fee)** | `src/lib/data/listing.ts` | **Hardcoded Business Data** | Medium: violates Rule 17 ("All monetary calculations must be authoritative on the server"). | Migrate fees to server-authoritative pricing engine / database fields during the pricing and booking stage. |
| **Seeded Aspen Glass House DB Records** | `schema.sql` (1 listing, 10 photos, 12 amenities, 4 reviews) | **Seed / Production Demo Data** | Low: conforms to Rule 36 ("Seed/demo data must be clearly separated from production data"). | Loaded idempotently in Supabase PostgreSQL; served live via authenticated database queries. |

---

## 2. Invariants & Rules Enforced

1. **No Silent Error Swallowing**: `getListingById()` now throws descriptive errors when database connection or record fetch fails. No mock fallback is returned during live execution.
2. **Deterministic Test Isolation**: Components are tested with explicit test fixtures in `tests/fixtures/` rather than relying on global production mocks.
3. **Authentication Boundary**: All upcoming booking and mutation operations must read identity strictly from the server session, never arbitrary database limits or client-provided user IDs.
