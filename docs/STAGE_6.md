# Stage 6: User Profiles, Wishlist, Verified Reviews, Messaging & Notifications Architecture

## 1. Overview
Stage 6 builds the community, social, and trust foundation of the marketplace on top of Stages 0–5. It introduces:
1. **User Profiles**: Real database-backed user profiles (`profiles` table), bio/display name management, public profile endpoints, role escalation prevention, and secure user-scoped avatar storage.
2. **Wishlist / Favorites**: Database-backed `wishlist_items` with unique composite constraints `(user_id, listing_id)`, optimistic toggles with automatic rollback, and full `/wishlist` management.
3. **Reviews & Ratings**: Verified-stay reviews strictly gated by completed and paid bookings. Zero arbitrary reviews, single-review uniqueness per stay (`UNIQUE(booking_id)`), 1–5 integer ratings, and real server-authoritative mathematical rating aggregation.
4. **Guest ↔ Host Messaging**: Relational messaging bounded to marketplace interactions (`conversations`, `messages`), participant-only authorization, sender ID spoofing prevention, unread counters, and fallback-tolerant real-time synchronization.
5. **In-App Notifications**: Server-authoritative event notifications for payment, booking, review, and messaging events with cryptographic/event-based idempotency keys, real-time unread badges, and Navbar integration.

---

## 2. User Profiles & Secure Avatar Storage

### Profiles Architecture
- **Table**: `public.profiles`
- **Fields**: `id` (UUID PK referencing `auth.users.id`), `full_name` (varchar), `avatar_url` (text), `bio` (text), `role` (enum: `guest`, `host`, `admin`), `created_at`, `updated_at`.
- **Identity Source**: Derives authenticated user identity exclusively from the Supabase session via `requireAuth(request)` / `createServerSupabaseClient()`. Client-provided `user_id` or `role` parameters are strictly rejected.
- **Privilege Boundaries**: Role modifications are forbidden via profile APIs. Only authorized host onboarding / admin routes can modify roles.

### Avatar Storage
- **Bucket**: `avatars` (Supabase Storage).
- **Validation**:
  - File size: max 2MB (`2 * 1024 * 1024` bytes).
  - Allowed MIME types: `image/jpeg`, `image/png`, `image/webp`.
  - Extension & Content match check.
- **User Scoping & Isolation**:
  - Storage path strictly formatted as `avatars/{userId}/{uuid}.{ext}`.
  - Users cannot upload or delete images outside their own `{userId}` folder.
  - Safe replacement: when a new avatar is uploaded and persisted, any prior avatar file is cleaned up safely without breaking the user experience.

---

## 3. Wishlist / Favorites Architecture

### Data Model & Constraints
- **Table**: `public.wishlist_items` (and legacy sync with `public.favorites`).
- **Fields**: `id` (UUID PK), `user_id` (UUID FK to `profiles.id`), `listing_id` (UUID FK to `listings.id`), `created_at`.
- **Constraints**: `UNIQUE(user_id, listing_id)` prevents duplicate wishlist records.
- **Foreign Key Actions**: `ON DELETE CASCADE` ensures clean referential integrity when listings or users are removed.

### Authorization & Product Semantics
- Only authenticated users can view, add, or remove items from their own wishlist.
- All operations derive `userId` from the verified session. Client manipulation of `user_id` in request payloads is rejected.
- Published status check: Adding unpublished or draft listings is prevented. If a saved listing is later unpublished or deleted, the wishlist view handles missing/inactive listings gracefully.

---

## 4. Reviews & Ratings: Verified-Stay System

### Verified Stay Invariants
A user can review a listing **ONLY** if:
1. They are authenticated.
2. They were the guest on a booking (`bookings.guest_id = auth.uid()`).
3. The booking belongs to that listing (`bookings.listing_id = listings.id`).
4. Booking status is `completed`.
5. Payment status is `succeeded` (or verified `legacy_confirmed`).
6. No review currently exists for that completed stay.

### Review Database
- **Table**: `public.reviews`
- **Fields**: `id` (UUID PK), `listing_id` (UUID FK), `booking_id` (UUID FK, `UNIQUE`), `guest_id` / `author_id` (UUID FK to `profiles.id`), `rating` (smallint), `comment` (text), `created_at`, `updated_at`.
- **Integrity**: `UNIQUE(booking_id)` at the database level renders duplicate review submissions physically impossible.
- **Validation**:
  - Rating: integer between 1 and 5 inclusive (`1 <= rating <= 5`).
  - Comment: trimmed string, minimum 5 characters, maximum 1000 characters.

### Authoritative Rating Aggregation
- Listing rating and review counts are never client-supplied.
- Calculated directly from `public.reviews` via `calculateListingRating(listingId)`:
  - Average rating computed with exact arithmetic and rounded to two decimal places: `Math.round((sum / count) * 100) / 100`.
  - Clean fallbacks: if 0 reviews, returns `null` rating score and count `0`.

---

## 5. Guest ↔ Host Messaging Architecture

### Relational Conversations
- **Table**: `public.conversations`
  - `id` (UUID PK), `listing_id` (UUID FK), `booking_id` (UUID FK, nullable), `guest_id` (UUID FK), `host_id` (UUID FK), `created_at`, `updated_at`.
  - `UNIQUE(listing_id, guest_id)`: Guarantees a single canonical conversation thread per guest-listing relationship, preventing split threads.
- **Table**: `public.messages`
  - `id` (UUID PK), `conversation_id` (UUID FK), `sender_id` (UUID FK), `body` (text), `read_at` (timestamptz, nullable), `created_at`.
  - Sender ID is derived exclusively from the session. Client-provided `senderId` in payloads is ignored.

### Participant Authorization Boundaries
- A user can only view conversations, read message threads, or post messages if `session.user.id === conversation.guest_id || session.user.id === conversation.host_id`.
- Unrelated third-party users attempting to guess conversation UUIDs or send messages receive `403 Forbidden` / `404 Not Found`.
- Read receipts: `markConversationRead` updates `read_at = NOW()` only for unread messages sent by the *other* participant.

### Realtime & Polling Resilience
- Client leverages Supabase Realtime channel subscriptions (`conversations:{convId}`) listening for `INSERT` on `messages` filtered by `conversation_id`.
- If realtime is disconnected or unavailable, automatic 10-second polling fallback ensures messages and unread counts stay synchronized.

---

## 6. Notifications & Idempotency Architecture

### In-App Notification System
- **Table**: `public.notifications`
- **Fields**: `id` (UUID PK), `user_id` (UUID FK), `type` (varchar enum), `title` (text), `body` (text), `href` (text), `idempotency_key` (varchar, unique), `read_at` (timestamptz, nullable), `created_at`.
- **Supported Notification Types**:
  - `booking_created`
  - `booking_confirmed`
  - `payment_succeeded`
  - `payment_failed`
  - `booking_cancelled`
  - `refund_processed`
  - `new_message`
  - `review_received`

### Notification Idempotency
- Duplicate event triggers (such as retried Stripe webhooks, concurrent booking updates, or duplicate message submissions) supply a deterministic `idempotencyKey` (e.g., `stripe_${eventId}_guest`, `msg_${messageId}_recipient`, `rev_${reviewId}_host`).
- A partial or complete unique constraint on `idempotency_key` ensures duplicate events return the existing notification without creating redundant records or skewing unread badge counters.

---

## 7. Row-Level Security (RLS) Matrix

| Table | SELECT Policy | INSERT Policy | UPDATE Policy | DELETE Policy |
| :--- | :--- | :--- | :--- | :--- |
| `profiles` | Public (sanitized) | System / Trigger / Auth | Own profile (`auth.uid() = id`) | Disallowed |
| `wishlist_items` | Own items (`auth.uid() = user_id`) | Own items (`auth.uid() = user_id`) | N/A | Own items (`auth.uid() = user_id`) |
| `reviews` | Public (all published reviews) | Eligible guest only (`auth.uid() = guest_id`) | Author only (`auth.uid() = guest_id`) | Author only (`auth.uid() = guest_id`) |
| `conversations` | Participants only (`auth.uid() IN (guest_id, host_id)`) | Participants only | Participants only | Disallowed |
| `messages` | Conversation participants | Conversation participants (`sender_id = auth.uid()`) | Sender/Recipient read mark | Disallowed |
| `notifications` | Own only (`auth.uid() = user_id`) | System / Verified domain | Own only (`auth.uid() = user_id`) | Own only (`auth.uid() = user_id`) |

---

## 8. Database Migrations
- Added migration: `drizzle/0004_user_experience.sql`
- Additive changes applied cleanly:
  - Created `wishlist_items` table with `UNIQUE(user_id, listing_id)`.
  - Created `conversations` table with `UNIQUE(listing_id, guest_id)`.
  - Created `messages` table with participant foreign keys and indexes.
  - Added `idempotency_key` and `href` columns to `notifications` with unique constraint.
  - Enhanced `reviews` table with `UNIQUE(booking_id)` constraint.
  - Comprehensive index creation across `guest_id`, `host_id`, `listing_id`, `booking_id`, `created_at`, `read_at`.
  - Enabled and configured PostgreSQL Row-Level Security on all new tables.

---

## 9. API Endpoints Reference

### User Profiles
- `GET /api/profile` - Retrieves authenticated user's profile and account metadata.
- `PATCH /api/profile` - Updates display name and bio (Zod validated).
- `POST /api/profile/avatar` - Uploads user avatar into Supabase Storage.
- `DELETE /api/profile/avatar` - Removes current user avatar.
- `GET /api/users/[id]` - Public sanitized profile view for hosts/guests.

### Wishlist / Favorites
- `GET /api/wishlist` - Lists authenticated user's saved properties with photos and pricing.
- `POST /api/wishlist` - Adds listing to user wishlist (idempotent).
- `DELETE /api/wishlist/[id]` - Removes listing from user wishlist.
- `GET /api/wishlist/check?listingId=[id]` - Checks if specific listing is saved.

### Reviews & Ratings
- `GET /api/listings/[id]/reviews` - Retrieves reviews and mathematical summary for listing.
- `GET /api/listings/[id]/reviews/eligibility` - Checks if current user has an unreviewed completed stay.
- `POST /api/listings/[id]/reviews` - Submits verified-stay review (validated rating 1–5, booking verified).
- `DELETE /api/reviews/[id]` - Deletes review (author-only verification).

### Messaging
- `GET /api/conversations` - Lists user conversations with last message, unread badge, and participant details.
- `POST /api/conversations` - Initiates conversation with listing host (or returns existing conversation).
- `GET /api/conversations/[id]` - Retrieves conversation details and chronological messages.
- `POST /api/conversations/[id]/messages` - Sends message (participant authorization enforced).
- `POST /api/conversations/[id]/read` - Marks conversation messages as read.

### Notifications
- `GET /api/notifications` - Fetches user notifications and authoritative unread count.
- `PATCH /api/notifications/[id]/read` - Marks single notification as read.
- `POST /api/notifications/read-all` - Marks all user notifications as read.
