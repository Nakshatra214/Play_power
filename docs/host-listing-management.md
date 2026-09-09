# Stage 3: Host Experience & Listing Management Foundation

## 1. Overview & Architecture

Stage 3 provides the host onboarding and listing management foundation for the marketplace. It transitions the application from a guest-only discovery view to a dual-sided platform where authenticated hosts can create, edit, save drafts of, upload photos to, preview, publish, and archive listings backed by PostgreSQL and Supabase Storage.

```
Authenticated Host
       │
       ▼
Host Onboarding (/become-host -> POST /api/host/onboard)
  - Transitions profile role: 'guest' -> 'host'
  - Server-verified: strict defense against admin role escalation
       │
       ▼
Host Dashboard (/host)
  - Queries real listings owned by authenticated host (status: draft | published | archived)
  - Metrics cards: Total, Published, Drafts, Archived
       │
       ▼
Listing Creation Wizard (/host/listings/new)
  - 7-step guided experience with instant draft persistence
  - Selects verified amenities from PostgreSQL lookup catalog
       │
       ▼
Supabase Storage Integration
  - Uploads images to 'listing-photos' bucket: listings/{listingId}/{uuid}.{ext}
  - MIME type (JPEG/PNG/WEBP) & 5MB size enforcement
  - Photo reordering, cover photo selection, and photo deletion
       │
       ▼
Publish Validation Gate
  - Server-side validation enforcing completeness (title >= 5, desc >= 20, photos >= 1, price >= $10)
  - If incomplete: returns HTTP 422 with structured missingFields array
  - If valid: transitions status 'draft' -> 'published'
       │
       ▼
Stage 2 Search & Discovery Engine
  - Published listings immediately appear in guest search and public /listing/[id]
  - Drafts and archived listings remain strictly isolated and invisible to guests
```

---

## 2. Host Onboarding & Role Escalation Defense

### Flow & Authorization
1. An authenticated guest accesses `/become-host` and triggers onboarding.
2. The endpoint `POST /api/host/onboard`:
   - Enforces authenticated session via `requireUser()`.
   - Rate-limited via `hostRateLimiter.check(..., 10, 60_000)`.
   - Evaluates current profile role. If already `host` or `admin`, returns existing status safely.
   - Strictly executes a server-authorized transition to `role = 'host'`.

### Anti-Escalation Guarantees
- **No Client Input Trust**: The endpoint accepts **no** body parameters. Role is never read from client input (`body.role` is ignored and rejected).
- **PostgreSQL Database Trigger**: PostgreSQL triggers (`trg_prevent_role_escalation` executing `prevent_role_self_escalation()`) reject any non-service-role attempt to assign `admin` or modify roles directly via client keys.
- **Zero Admin Escalation**: A normal user cannot transition to `admin` or `moderator` through any public or host API.

---

## 3. Server Identity & Listing Ownership Enforcement

All listing read, update, publish, archive, and photo mutations strictly derive host identity from the server-side Supabase session:

```ts
// src/lib/auth/server.ts
export async function requireHost(): Promise<UserProfile> {
  const profile = await requireAuth();
  if (profile.role !== "host" && profile.role !== "admin") {
    throw new AuthError("FORBIDDEN", "Host capabilities required", 403);
  }
  return profile;
}
```

### Ownership Assertion
Every mutation verifies ownership before performing database or storage operations:

```ts
export async function assertListingOwnership(listingId: string, hostId: string): Promise<void> {
  const { data: listing, error } = await supabaseAdmin
    .from("listings")
    .select("id, host_id")
    .eq("id", listingId)
    .single();

  if (error || !listing) {
    throw new AuthError("NOT_FOUND", "Listing not found", 404);
  }

  if (listing.host_id !== hostId) {
    throw new AuthError("FORBIDDEN", "You do not have permission to manage this listing", 403);
  }
}
```

A host cannot:
- View drafts of another host.
- Edit or update another host's listing.
- Upload photos to another host's listing.
- Delete or reorder photos on another host's listing.
- Publish or archive another host's listing.

---

## 4. Listing Lifecycle & State Machine

The listing model enforces three primary statuses: `draft`, `published`, and `archived`.

```
                    ┌──────────────┐
                    │    Draft     │
                    └──────┬───────┘
                           │
                 validatePublishReadiness()
                           │
                           ▼
                    ┌──────────────┐
                    │  Published   │
                    └──────┬───────┘
                           │
                     archiveListing()
                           │
                           ▼
                    ┌──────────────┐
                    │   Archived   │
                    └──────────────┘
```

| Status | Public Search Visibility | Public Detail (`/listing/[id]`) | Host Dashboard Visibility | Host Preview Route |
|---|---|---|---|---|
| `draft` | **Hidden** | **404 Not Found** | Visible to owner | Visible to owner |
| `published` | **Visible** | **Visible** | Visible to owner | Visible to owner |
| `archived` | **Hidden** | **404 Not Found** | Visible to owner | Visible to owner |

### Draft Flexibility vs Publish Rigor
- **Draft Creation**: Requires only a valid `title` (1–100 characters). Partial drafts can be saved at any stage in the multi-step wizard.
- **Publish Validation**: Publishing is authoritative on the server (`POST /api/host/listings/[id]/publish`). It executes `validatePublishReadiness` checking:
  - Title: Minimum 5 characters
  - Description: Minimum 20 characters
  - Property Type: Required (valid string)
  - Address Line & City: Required
  - Country: Required
  - Guests: Minimum 1
  - Bathrooms: Minimum 0.5
  - Nightly Price: Minimum $10
  - Photos: Minimum 1 photo stored in database

If any requirement fails, the server responds with `422 Unprocessable Entity` containing an explicit list of missing fields. The listing remains in `draft` status until all criteria are satisfied.

---

## 5. Photo Storage Architecture & Security

Photos are stored directly in Supabase Storage under the public `listing-photos` bucket.

### Storage Object Hierarchy
```
listing-photos/
  └── listings/
        └── {listingId}/
              └── {uuid}.{ext}
```

### Security & Validation
1. **Host Verification**: The uploading user must own `{listingId}`.
2. **MIME Validation**: Restricts uploads strictly to `image/jpeg`, `image/png`, and `image/webp`. File extension is generated by the server based on the verified MIME type.
3. **Payload Bounds**: Enforces maximum file size of 5 MB (5 * 1024 * 1024 bytes). Empty files are rejected.
4. **No Path Traversal**: Clients cannot pass arbitrary bucket names, folder prefixes, or file keys. The server constructs the storage key using `crypto.randomUUID()`.
5. **Orphan Cleanup**: If database insertion fails after storage upload succeeds, the server immediately issues a cleanup deletion against the storage bucket to avoid orphaned files.
6. **Hero Photo Selection**: The first uploaded photo is automatically assigned `is_hero = true`. Hosts can designate any uploaded photo as the cover/hero photo. When a hero photo is deleted, the system automatically promotes the next photo in display order to be the hero.

---

## 6. Amenities Integration

Amenities are queried directly from the normalized PostgreSQL `amenities` lookup table.
- When creating or editing a listing, amenity selections are synchronized in the `listing_amenities` junction table (`listing_id`, `amenity_id`).
- Primary key on `(listing_id, amenity_id)` prevents duplicate relations.
- Amenities are categorized (Essentials, Features, Safety, Location) and rendered with verified icons.

---

## 7. Host API Reference

| Method | Endpoint | Auth Required | Rate Limit | Description |
|---|---|---|---|---|
| `POST` | `/api/host/onboard` | Authenticated Guest | 10/min | Enables host capability (`guest -> host`) |
| `GET` | `/api/host/amenities` | Public / Host | 60/min | Returns list of available amenities |
| `GET` | `/api/host/listings` | Authenticated Host | 60/min | Lists all properties owned by authenticated host |
| `POST` | `/api/host/listings` | Authenticated Host | 20/min | Creates a new listing in `draft` status |
| `GET` | `/api/host/listings/[id]` | Listing Owner | 60/min | Retrieves full listing detail including draft fields |
| `PATCH` | `/api/host/listings/[id]` | Listing Owner | 30/min | Updates listing metadata and amenities |
| `DELETE` | `/api/host/listings/[id]` | Listing Owner | 20/min | Soft-archives the listing |
| `POST` | `/api/host/listings/[id]/publish` | Listing Owner | 20/min | Validates completeness and transitions `draft -> published` |
| `POST` | `/api/host/listings/[id]/archive` | Listing Owner | 20/min | Transitions listing to `archived` |
| `POST` | `/api/host/listings/[id]/photos` | Listing Owner | 30/min | Uploads image to Supabase Storage & inserts photo record |
| `DELETE` | `/api/host/listings/[id]/photos/[photoId]` | Listing Owner | 30/min | Removes photo from DB and deletes file from bucket |
| `PATCH` | `/api/host/listings/[id]/photos/reorder` | Listing Owner | 30/min | Updates photo display ordering and hero designation |

---

## 8. Host Routes

- `/become-host`: Informational landing page for guests explaining host benefits with one-click transition CTA.
- `/host`: Real database-backed host dashboard with metrics, status filter tabs (All, Published, Drafts, Archived), and quick actions (Edit, Preview, Publish, Archive).
- `/host/listings/new`: 7-step listing wizard supporting instant draft saving, Supabase photo upload, amenities checklist, and publication review.
- `/host/listings/[id]/edit`: Full listing editor allowing continuous updates to all fields, photo reordering, and amenities.
- `/host/listings/[id]/preview`: Private preview mode for listing owners rendering the exact guest view (`ListingClientView`) with a top management banner.

---

## 9. Known Limitations & Deferred Work

- **Availability & Pricing Engine**: Stage 3 manages `price_per_night` exclusively as the base nightly price. Dynamic seasonal pricing, weekend rates, cleaning fees, and booking calendar reservations belong to subsequent stages.
- **Guest Reservations & Checkout**: Payment processing, Stripe integration, and guest booking workflows belong to the Booking and Payments stages.
