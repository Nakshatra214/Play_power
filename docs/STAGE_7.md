# Stage 7: Admin + Moderation + Production Hardening

## 1. Admin Architecture
- **Route Protection & Server-Side Authorization**:
  - `/admin`, `/admin/users`, `/admin/listings`, `/admin/reviews`, `/admin/reports`, `/admin/audit-logs`.
  - Enforced server-side via `requireAdmin()` in `src/lib/auth/server.ts`, which reads the authenticated Supabase session, fetches the authoritative profile from PostgreSQL, and ensures `role === 'admin'`.
  - Every administrative route handler and page independently enforces `requireAdmin()`. No client-supplied roles, parameters, or localStorage tokens are trusted.
  - Role escalation prevention: Non-admin users attempting to call admin mutations or access admin dashboards are rejected with HTTP 403 Forbidden.
- **Admin Dashboard Overview**:
  - Located at `/admin`.
  - Displays high-level aggregated operational metrics:
    - User breakdown (Total, Guests, Hosts, Admins, Suspended).
    - Listing breakdown (Total, Published, Draft, Archived).
    - Booking breakdown (Total, Confirmed, Pending, Cancelled, Completed).
    - Review counts & hidden status counts.
    - Abuse report counts by status (Open, Investigating, Resolved).
    - System health check probe (live latency & connection state).

## 2. Moderation Systems

### User Management (`/admin/users`)
- Administrators can search users by name, filter by role (`guest`, `host`, `admin`), and filter by suspension status (`active`, `suspended`).
- **User Suspension Model**:
  - Suspended accounts are flagged in PostgreSQL with `is_suspended = true`, `suspended_at`, and `suspension_reason`.
  - Historical data (bookings, payments, reviews) are strictly preserved—users are never deleted as a moderation shortcut.
  - Active suspension enforcement: The server-side guard `assertNotSuspended(userId)` blocks suspended users from:
    - Creating new bookings (`POST /api/bookings`)
    - Initiating payments (`POST /api/payments/create-intent`)
    - Publishing host listings (`POST /api/host/listings/[id]/publish`)
    - Sending messages in conversations (`POST /api/conversations/[id]/messages`)
    - Submitting reviews (`POST /api/listings/[id]/reviews`)
  - **Admin Immunity**: To prevent emergency administrative lockout, administrative accounts cannot be suspended via the API (`CANNOT_SUSPEND_ADMIN`), and `assertNotSuspended` exempts admin actors.

### Listing Moderation (`/admin/listings`)
- Full listing moderation table with status filters (`all`, `published`, `draft`, `archived`) and search.
- Status transition allowlist: Only valid status values (`draft`, `published`, `archived`) are accepted by `moderateListingSchema`.
- **Integrity Preservation**: Archiving or unpublishing a listing never cascade-deletes existing bookings, payment records, messages, or reviews.

### Review Moderation (`/admin/reviews`)
- Reviews can be inspected, searched, filtered by visibility, and moderated.
- **Soft-Hide Semantics**: Inappropriate reviews are soft-hidden (`is_hidden = true`, `hidden_at`, `hidden_reason`).
- **Authoritative Rating Isolation**: Hidden reviews are automatically excluded from public listing review counts and average rating calculations in `getListingReviews()`. Historical booking relations remain intact.

## 3. Reports & Abuse System
- **Database Schema (`reports`)**:
  - `id`: UUID primary key.
  - `reporter_id`: Foreign key to `profiles(id)`, strictly derived from authenticated session.
  - `target_type`: Controlled enum (`listing`, `review`, `user`, `message`).
  - `target_id`: ID of the reported entity (foreign entity existence validated before insert).
  - `reason`: Structured reason string.
  - `description`: Optional context description.
  - `status`: Controlled enum (`open`, `investigating`, `resolved`, `dismissed`).
  - `assigned_to`: Nullable foreign key to `profiles(id)`.
  - `resolution_notes`: Moderation notes.
  - `created_at`, `updated_at`, `resolved_at`.
- **User-Facing Reporting**:
  - Added reusable `ReportModal` to `ListingHeader.tsx` allowing guests to report inappropriate listings directly.
  - `POST /api/reports`: Validates payload against `createReportSchema`, derives `reporter_id` from server session, applies `reportRateLimiter` (max 5 reports per 15 minutes per user).
- **Admin Resolution Queue (`/admin/reports`)**:
  - Admins can filter by status, assign reports to staff, investigate, resolve, or dismiss reports with resolution notes.

## 4. Audit Logging
- **Database Schema (`audit_logs`)**:
  - `id`: UUID primary key.
  - `actor_id`: Foreign key to `profiles(id)`, null for system actions.
  - `action`: Canonical action string (e.g., `ADMIN_USER_SUSPENDED`, `ADMIN_LISTING_PUBLISHED`, `ADMIN_REPORT_RESOLVED`).
  - `table_name`: Target database table.
  - `record_id`: Target entity primary key.
  - `old_data`: Sanitized JSON snapshot before mutation.
  - `new_data`: Sanitized JSON snapshot after mutation.
  - `created_at`: Timestamp.
- **Security & Immutability**:
  - Append-only from application perspective. No update or delete endpoints exist.
  - RLS enabled: Public and regular users have no read or write permissions.
  - **Automatic Secret Sanitization**: `sanitizeAuditPayload()` recursively scrubs sensitive keys (`password`, `token`, `secret`, `stripe_secret`, `authorization`, `cookie`, `card`, `cvv`, `service_role`, `api_key`, etc.) before persisting to the audit ledger.
- **Audit Log Viewer (`/admin/audit-logs`)**:
  - Paginated audit log explorer with action filter, table filter, actor details, and formatted JSON diff inspection.

## 5. Rate Limiting Architecture
- **Pluggable `RateLimiter` Interface** (`src/lib/security/rate-limiter.ts`):
  - In Development / CI: `MemoryRateLimiter` (sliding-window timestamp algorithm with automatic memory pruning).
  - In Multi-Node Production: `UpstashRedisRateLimiter` (atomic pipeline execution over REST API; enabled when `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` are present).
- **Protected Endpoints & Thresholds**:
  - Authentication: 5 attempts per 15 minutes.
  - Booking Creation: 10 requests per 10 minutes.
  - Payment Intent: 5 requests per 10 minutes.
  - Messaging: 30 messages per minute.
  - Reviews: 5 reviews per hour.
  - Abuse Reports: 5 reports per 15 minutes.
  - Admin Mutations: 60 actions per minute.

## 6. Security Headers & CSP
- Configured in `next.config.ts`:
  - `Content-Security-Policy`:
    - `default-src 'self'`.
    - `script-src 'self' 'unsafe-eval' 'unsafe-inline' https://js.stripe.com`.
    - `frame-src 'self' https://js.stripe.com https://hooks.stripe.com`.
    - `connect-src 'self' https://api.stripe.com https://*.supabase.co wss://*.supabase.co`.
    - `img-src 'self' data: blob: https:`.
  - `X-Frame-Options: DENY`.
  - `X-Content-Type-Options: nosniff`.
  - `Referrer-Policy: strict-origin-when-cross-origin`.
  - `Permissions-Policy: camera=(), microphone=(), geolocation=()`.
  - `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload` (in production).

## 7. Environment Variables & Validation
- Standardized in `src/lib/env.ts` with strict Zod schema validation:
  - **Server-Only**:
    - `DATABASE_URL`
    - `SUPABASE_SERVICE_ROLE_KEY`
    - `STRIPE_SECRET_KEY`
    - `STRIPE_WEBHOOK_SECRET`
    - `UPSTASH_REDIS_REST_URL` (optional)
    - `UPSTASH_REDIS_REST_TOKEN` (optional)
  - **Public (Browser-Accessible)**:
    - `NEXT_PUBLIC_SUPABASE_URL`
    - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
    - `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`
    - `NEXT_PUBLIC_APP_URL`
- Updated `.env.example` with clear documentation of all required variables.

## 8. Observability & Health Checks
- **Error Redaction Logger** (`src/lib/observability/logger.ts`):
  - Wraps logging calls to automatically redact API keys, Stripe secret keys (`sk_live_`, `sk_test_`), webhook secrets (`whsec_`), and authorization headers before outputting to stdout/stderr.
- **Sanitized Health Checks**:
  - `GET /api/health`: Validates database connectivity without dumping database records or internal paths.
  - `GET /api/health/live`: Liveness probe for container orchestrators (Kubernetes, AWS ECS).
  - `GET /api/health/ready`: Readiness probe verifying PostgreSQL connection is active and ready for traffic.

## 9. Database Performance & Indexes
- Migration `0005_admin_moderation.sql` added targeted B-tree indexes:
  - `idx_profiles_suspended (is_suspended, suspended_at)`
  - `idx_reviews_hidden (is_hidden)`
  - `idx_reports_status (status)`
  - `idx_reports_target (target_type, target_id)`
  - `idx_reports_reporter (reporter_id)`
  - `idx_reports_created (created_at DESC)`
  - `idx_audit_logs_actor (actor_id)`
  - `idx_audit_logs_created (created_at DESC)`
  - `idx_audit_logs_entity (table_name, record_id)`
- Metrics Aggregation: `getAdminMetrics()` runs fast parallel count queries with indexed filters rather than scanning full table rows.

## 10. SEO, Sitemap, & Robots
- **Metadata**:
  - `src/app/layout.tsx`: OpenGraph, Twitter card tags, canonical base URL, and dynamic title templates (`%s | StayHub`).
  - `src/app/listing/[id]/page.tsx`: Dynamic OpenGraph and Twitter card metadata generation using listing title, description, and primary photo.
- **Sitemap** (`src/app/sitemap.ts`):
  - Generates dynamic XML sitemap with homepage, `/search`, `/become-host`, and all published listing URLs (`/listing/[id]`).
  - Private routes (`/admin`, `/account`, `/trips`, `/messages`, `/wishlist`) are strictly excluded.
- **Robots** (`src/app/robots.ts`):
  - Allows public crawling of `/`, `/search`, `/listing/`.
  - Explicitly disallows `/admin*`, `/account*`, `/trips*`, `/host*`, `/messages*`, `/wishlist*`, and `/api/*`.

## 11. Verification Summary
- **Typecheck**: 0 errors (`npm run typecheck` passed).
- **Lint**: 0 errors, 13 pre-existing image element warnings (`npm run lint` passed).
- **Unit & Integration Tests**: 34 test files, 252 tests passed (`npm test` passed).
- **Playwright E2E Tests**: 48 tests passed (`npx playwright test --workers=1` passed).
- **Production Build**: Successful optimized compilation (`npm run build` passed).
- **npm audit**: 4 moderate devDependencies vulnerabilities in development CLI tool `drizzle-kit` (documented, non-runtime).
