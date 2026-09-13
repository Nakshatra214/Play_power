# System Architecture — Airbnb Marketplace Clone

## 1. Overview & Architecture Summary

This repository implements a full-stack, production-grade vacation rental marketplace inspired by Airbnb. The application is built with **Next.js 15 (App Router)**, **TypeScript**, **Supabase (PostgreSQL, Auth, Storage)**, **Drizzle ORM**, **Upstash Redis**, **Stripe**, and **Resend**.

The system strictly follows a layered architecture where presentation, API routing, business domain logic, and persistence are decoupled. All security-sensitive invariants (user identity, pricing calculations, calendar availability, and booking locks) are authoritative on the server and enforced at the database level.

---

## 2. High-Level Architecture Diagram

The system architecture consists of five primary layers:

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                                 1. CLIENT & BROWSER TIER                               │
│  - Guests (Search, Listing View, Sticky Booking Card, Photo Tour, Lightbox, Checkout)  │
│  - Hosts (Listing Wizard, Photo Uploader, Calendar Availability, Earnings Dashboard)   │
│  - Admins (Platform Moderation, Listing Approvals, User Reports, Security Audit Log)   │
└───────────────────────────────────────────┬────────────────────────────────────────────┘
                                            │ HTTPS / JSON / Cookies
                                            ▼
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                           2. NEXT.JS 15 APP ROUTER TIER                                │
│  - React Server Components (RSC): Initial HTML streaming, SSR listing & search pages   │
│  - Client Components: Interactive booking calculator, image galleries, reviews modal   │
│  - Authentication Boundary: Supabase SSR cookie session verification & RBAC checks     │
└───────────────────────────────────────────┬────────────────────────────────────────────┘
                                            │
                                            ▼
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                                3. API ROUTE HANDLERS                                   │
│  - /api/auth/*          - /api/bookings/*       - /api/payments/*                      │
│  - /api/search          - /api/listings/*       - /api/webhooks/stripe                 │
│  - /api/host/*          - /api/admin/*          - /api/reviews/*                       │
│  - /api/wishlist/*      - /api/conversations/*  - /api/health                          │
│                                                                                        │
│  [Cross-Cutting: Zod Schema Validation · Upstash Rate Limiting · Structured Auditing] │
└───────────────────────────────────────────┬────────────────────────────────────────────┘
                                            │
                                            ▼
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                            4. DOMAIN & BUSINESS SERVICES                               │
│  ┌─────────────────────────┬─────────────────────────┬──────────────────────────────┐  │
│  │ Booking & Pricing       │ Host & Listing          │ Payment Service              │  │
│  │ - Nightly rate calc     │ - Listing lifecycle     │ - Stripe PaymentIntents      │  │
│  │ - Cleaning/service fees │ - Room photo labeling   │ - Webhook signature verify   │  │
│  │ - Availability check    │ - Host earnings ledger  │ - Demo payment fallback      │  │
│  │ - Idempotency lock      │ - Reservation management│ - Escrow & refund logic      │  │
│  ├─────────────────────────┼─────────────────────────┼──────────────────────────────┤  │
│  │ Cache & Rate Limiting   │ Transactional Email     │ Admin & Moderation           │  │
│  │ - Upstash Redis client  │ - Resend Email API      │ - Content moderation         │  │
│  │ - Sliding-window limits │ - Booking confirmations │ - Report resolution          │  │
│  │ - In-memory fallback    │ - Cancellation alerts   │ - Audit log recorder         │  │
│  └─────────────────────────┴─────────────────────────┴──────────────────────────────┘  │
└───────────────────────────────────────────┬────────────────────────────────────────────┘
                                            │
                                            ▼
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                        5. PERSISTENCE & EXTERNAL SERVICES                              │
│  ┌───────────────────────┬───────────────────────┬──────────────────────────────────┐  │
│  │ Supabase PostgreSQL   │ Supabase Auth & Store │ Third-Party Cloud Services       │  │
│  │ - Drizzle ORM queries │ - GoTrue Auth service │ - Stripe API (Card processing)   │  │
│  │ - Exclusion GIST lock │ - Secure JWT sessions │ - Upstash Redis (Serverless)     │  │
│  │ - Row Level Security  │ - Storage bucket for  │ - Resend API (Transactional email)│
│  │ - Relational schema   │   listing image files │                                  │  │
│  └───────────────────────┴───────────────────────┴──────────────────────────────────┘  │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Core Components & Subsystems

### 3.1 Client & Browser Tier
- **Guest Experience**: Homepage feed, faceted search (destination, dates, guest counts, price range), listing detail page with interactive photo tour overlay and lightbox viewer, sticky reservation card, and checkout flow.
- **Host Experience**: Multi-step property onboarding, Supabase Storage image uploader, room labeling, pricing configurations, and reservation management.
- **Admin Experience**: Platform moderation dashboard, listing review and suspension, user report resolution, and immutable audit logs.
- **Technology**: React 19, Next.js 15, Tailwind CSS, Lucide React icons, and React Hook Form with Zod validation.

### 3.2 Next.js App Router & API Route Handlers
- **Server Components (RSC)**: Stream initial HTML directly from server-side database fetches, ensuring fast Time to First Byte (TTFB) and zero client-side layout shift.
- **API Route Handlers (`src/app/api/`)**: RESTful JSON endpoints executing under Node.js runtime with strict request validation, authentication checks, and rate limits:
  - `/api/auth/*`: Session validation, login, signup, and logout.
  - `/api/search`: Multi-criteria search with date availability and pricing filters.
  - `/api/listings` & `/api/listing/[id]`: Listing retrieval and draft/publish state management.
  - `/api/bookings` & `/api/bookings/quote`: Price quoting and concurrency-safe booking creation.
  - `/api/payments/create-intent` & `/api/payments/demo-confirm`: Stripe payment intents and demo fallback flow.
  - `/api/webhooks/stripe`: Cryptographically verified Stripe webhook handler.
  - `/api/host/*`: Host property catalog, calendar locks, and reservation management.
  - `/api/admin/*`: Platform KPIs, listings moderation, reports, and audit trail inspection.
  - `/api/reviews`, `/api/wishlist`, `/api/conversations`, `/api/notifications`: User engagement subsystems.
  - `/api/health`: Automated readiness and health verification endpoint.

### 3.3 Authentication & Authorization
- **Session Management**: Supabase Auth integration via `@supabase/ssr` cookies. Access tokens are stored in secure, HttpOnly, SameSite cookies.
- **Role-Based Access Control (RBAC)**: Users are assigned authoritative roles (`guest`, `host`, `admin`) in the database.
- **Server Security Helpers**: `requireAuth()` and `requireRole()` guard API endpoints and server components. Client-submitted identities (`user_id`, `role`, `host_id`) are discarded in favor of the verified session.

### 3.4 Domain Services (`src/lib/`)
- **Booking & Pricing Service (`src/lib/booking/`)**:
  - Authoritative price calculation: `total = (nights * nightly_rate) + cleaning_fee + service_fee + occupancy_tax`.
  - Date conflict detection against existing active/confirmed bookings.
  - Lifecycle state machine: `pending` → `confirmed` → `completed` (or `cancelled`).
- **Host & Listing Service (`src/lib/data/host-listings.ts`, `src/lib/data/listing.ts`)**:
  - Listing creation, draft validation, photo ordering, and publication.
  - Host reservation management and earnings calculation.
- **Payment Service (`src/lib/payments/service.ts`)**:
  - Stripe PaymentIntent creation with server-calculated amounts.
  - Idempotent Stripe webhook handling (`payment_intent.succeeded`).
  - **Demo Payment Flow**: Seamless built-in fallback allowing complete end-to-end booking verification without live Stripe test keys.
- **Email Service (`src/lib/email/service.ts`)**:
  - Integration with the Resend API.
  - Automated HTML email dispatch for booking confirmations, cancellations, and host notifications.
- **Cache & Rate Limiting (`src/lib/redis.ts`)**:
  - Upstash Redis REST client.
  - Sliding-window rate limiting on sensitive routes (auth, booking mutations, payments).
  - High-performance caching for listing reads with an automatic graceful in-memory fallback.
- **Observability & Auditing (`src/lib/observability/`, `src/lib/data/audit.ts`)**:
  - Immutable audit logs (`audit_logs` table) for administrative and financial operations.
  - Sanitized logging that prevents exposure of secrets, tokens, or personal identifiers.

### 3.5 Persistence Layer
- **Supabase PostgreSQL & Drizzle ORM**:
  - Strongly typed relational database schema defined in `src/db/schema.ts` and managed via SQL migrations (`drizzle/`).
  - Tables: `users`, `listings`, `photos`, `amenities`, `bookings`, `payments`, `reviews`, `conversations`, `messages`, `notifications`, `wishlists`, `reports`, `audit_logs`.
  - **Exclusion Constraints**: PostgreSQL `btree_gist` exclusion constraint preventing overlapping date ranges for confirmed bookings on the same listing:
    ```sql
    EXCLUDE USING gist (listing_id WITH =, daterange(check_in, check_out) WITH &&)
    WHERE (status = 'confirmed')
    ```
  - **Row Level Security (RLS)**: Policies ensuring guests only access their own reservations, hosts only manage their own properties, and admins have platform-wide oversight.
- **Supabase Storage**:
  - Cloud storage bucket for property photo uploads, room galleries, and user profile avatars.

---

## 4. Key Marketplace Workflows

### 4.1 Booking & Authoritative Pricing Flow
```
Guest selects dates/guests
       │
       ▼
POST /api/bookings/quote ──► Server calculates exact prices, fees, and taxes
       │
       ▼
Guest clicks "Reserve"
       │
       ▼
POST /api/bookings ────────► 1. Authenticate guest from session
                             2. Check calendar availability
                             3. Create booking record (status: 'pending')
                             4. Return booking ID and price quote
```

### 4.2 Payment & Confirmation Flow (Stripe & Demo Modes)
```
Booking 'pending'
       │
       ├─────────────────────────────────┬─────────────────────────────────┐
       ▼ (Production / Stripe)           ▼ (Evaluation / Demo Mode)        │
POST /api/payments/create-intent   POST /api/payments/demo-confirm        │
Creates Stripe PaymentIntent       Bypasses external Stripe gateway        │
       │                                 │                                 │
Guest completes payment on card          Simulates instant clearance       │
       │                                 │                                 │
Stripe sends webhook                     │                                 │
POST /api/webhooks/stripe                │                                 │
       ├─────────────────────────────────┴─────────────────────────────────┤
       ▼
Record payment record in database (status: 'succeeded')
       │
       ▼
Update booking status to 'confirmed' (activates PostgreSQL exclusion constraint)
       │
       ▼
Resend Email Service sends booking confirmation email to guest & host
```

### 4.3 Host & Listing Management Flow
```
Host opens /become-host
       │
       ▼
Enters title, description, location, bedroom/bathroom stats, price
       │
       ▼
Uploads photos directly to Supabase Storage (assigns room labels & hero photo)
       │
       ▼
POST /api/listings (status: 'draft' or 'published')
       │
       ▼
Listing immediately searchable and bookable by guests
```

### 4.4 Admin & Moderation Flow
```
Admin opens /admin
       │
       ▼
Server verifies 'admin' role via requireRole(['admin'])
       │
       ▼
Inspects platform KPIs, active listings, reported content, and audit trail
       │
       ▼
Actions (Approve, Suspend, Resolve Report) written to audit_logs table
```

---

## 5. Security & Data Integrity Guarantees

1. **Zero Client Trust**: All pricing, fees, tax calculations, user IDs, and permissions originate and execute strictly on the server.
2. **Double-Booking Prevention**: Enforced through both transactional optimistic checks in the application code and hard PostgreSQL exclusion constraints (`btree_gist`) in the database.
3. **Secret Isolation**: All sensitive credentials (`SUPABASE_SERVICE_ROLE_KEY`, `STRIPE_SECRET_KEY`, `RESEND_API_KEY`, `UPSTASH_REDIS_REST_TOKEN`) reside exclusively on the server and are never bundled into client-side code.
4. **Idempotency**: Webhook events and booking submissions utilize idempotency keys to eliminate duplicate processing from network retries.
5. **Rate Limiting**: Critical endpoints are protected by Upstash Redis sliding-window algorithms to mitigate brute-force and Denial of Service (DoS) attempts.
