# Stage 1: Authentication, Authorization & Security Architecture

## 1. Authentication Architecture

The application implements Supabase Auth integrated with Next.js App Router using `@supabase/ssr`.

### Key Components:
- **Server Client** (`src/lib/supabase/server-client.ts`): Uses `@supabase/ssr` with Next.js `cookies()` to read and set authentication tokens securely in HTTP cookies.
- **Browser Client** (`src/lib/auth/client.ts`): Browser-safe client configured via `createBrowserClient()` to ensure client-side authentication interactions seamlessly synchronize with browser cookies.
- **Middleware** (`src/middleware.ts`): Intercepts incoming requests to refresh expiring Supabase sessions and protects secure route paths.
- **Auth Endpoints**:
  - `POST /api/auth/login`: Authenticates credentials with rate-limiting.
  - `POST /api/auth/signup`: Registers new users, synchronizes profiles, and rate-limits requests.
  - `POST /api/auth/logout`: Clears the session and expires cookies.
  - `GET /api/auth/me`: Inspects the active session, returning sanitized user and profile information.

---

## 2. Session Management & Cookie Security

1. **No Client LocalStorage Secrets**: Authentication state is maintained strictly via HTTP cookies managed by `@supabase/ssr`.
2. **Session Persistence**: Sessions persist across browser navigation, tab closes, and page refreshes.
3. **Session Refresh**: Every request routed through `src/middleware.ts` invokes `supabase.auth.getUser()`, refreshing the session token with the Supabase Auth server.

---

## 3. Profile Identity Mapping

The system enforces a strict 1-to-1 relational mapping between Supabase Auth and application domain models:

```
Supabase Auth (auth.users)
        │
        ▼ (id: UUID)
Public Profiles (public.profiles)
        │
        ▼ (guest_id: UUID)
Bookings (public.bookings)
```

- **Trigger Synchronization**: Database trigger `trg_on_auth_user_created` automatically inserts a corresponding row in `public.profiles` with default role `'guest'` upon auth signup.
- **Fallback Synchronization**: `getCurrentProfile()` includes a fallback synchronization mechanism: if a user authenticated via external providers lacks a profile record, a minimal profile is safely provisioned via `supabaseAdmin`.

---

## 4. Authorization & Role Hierarchy

Authorization is authoritative on the server and enforced via `src/lib/auth/server.ts`:

- `requireUser()`: Rejects unauthenticated requests with HTTP 401.
- `requireRole(allowedRoles)`: Queries `public.profiles.role` for the authenticated caller and rejects unauthorized roles with HTTP 403.
- `assertOwnership(resourceOwnerId, actorId)`: Verifies that the acting user owns the target resource or holds the `'admin'` role.
- **Role Escalation Protection**: PostgreSQL trigger `trg_prevent_role_escalation` prevents non-admin users from altering `profiles.role` or `profiles.is_superhost`.

---

## 5. RLS Security Audit Matrix

| Table | RLS Active | Public Access | Authenticated Access | Modification Policies |
| :--- | :--- | :--- | :--- | :--- |
| `profiles` | **YES** | SELECT all public profiles | SELECT all | UPDATE only own profile (`id = auth.uid()`). Role changes blocked by trigger. |
| `listings` | **YES** | SELECT published listings | SELECT published + own listings | INSERT/UPDATE only by owner (`host_id = auth.uid()`). Admin can view all. |
| `listing_photos` | **YES** | SELECT photos of published | SELECT published + own | ALL operations restricted to listing owner (`host_id = auth.uid()`). |
| `listing_amenities` | **YES** | SELECT amenities of published | SELECT published + own | Managed exclusively by listing host. |
| `bookings` | **YES** | NONE | SELECT own bookings (guest) or listing bookings (host) | INSERT only for self (`guest_id = auth.uid()`). UPDATE only own pending bookings. |
| `payments` | **YES** | NONE | SELECT payments on own bookings (`b.guest_id = auth.uid()`) | INSERT/UPDATE restricted exclusively to trusted server context (`service_role`). |
| `reviews` | **YES** | SELECT reviews of published | SELECT reviews of published | INSERT only if `author_id = auth.uid()` AND caller completed a verified booking on that listing. |
| `favorites` | **YES** | NONE | SELECT own favorites (`user_id = auth.uid()`) | ALL operations restricted to `user_id = auth.uid()`. |
| `notifications` | **YES** | NONE | SELECT own notifications (`user_id = auth.uid()`) | UPDATE `is_read` only for `user_id = auth.uid()`. |
| `audit_logs` | **YES** | NONE | Admin only (`public.is_admin()`) | Append-only system ledger. User modification blocked. |

---

## 6. Hardening of Booking Identity

In compliance with Rule 8, 9, 10, and 11:
- **Removed Fake Booking IDs**: Deprecated `bk-${Date.now()}`.
- **Removed Arbitrary Profiles**: Deprecated `supabaseAdmin.from("profiles").select("id").limit(1)`.
- **Enforced Server Derivation**: `guest_id` is bound strictly to `user.id` resolved from the verified server session. Client-provided `guest_id` is rejected.
- **Authoritative Pricing**: Total price is computed server-side using listing rates and dates rather than trusting client payloads.
- **Exclusion Constraints**: Detects date overlap conflicts (`23P01`) and returns clean 409 Conflict.

---

## 7. Rate Limiting Architecture

- **Interface Abstraction** (`RateLimiter`): Defined in `src/lib/security/rate-limiter.ts`.
- **In-Memory Adapter** (`MemoryRateLimiter`): Sliding-window rate limiting used for local development and CI testing.
- **Production Roadmap**: Designed to be replaced with a distributed Redis or Upstash adapter in multi-instance environments without changing application logic.
- **Enforced Thresholds**:
  - Login: 5 requests / 60 seconds per email.
  - Signup: 5 requests / 60 seconds per email.
  - Booking: 10 requests / 60 seconds per user.

---

## 8. Service Role Isolation

- `SUPABASE_SERVICE_ROLE_KEY` is isolated strictly to `src/lib/supabase/server.ts` protected with `import "server-only"`.
- Zero imports of `supabaseAdmin` or service-role credentials in client components or browser bundles.
