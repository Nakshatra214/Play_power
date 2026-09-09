# Stage 2: Guest Experience, Property Search & Listing Discovery Engine

## 1. Overview & Architecture

Stage 2 delivers a database-backed search and discovery engine for guests browsing rental properties. All search interactions query live PostgreSQL/Supabase data. No mock listings, random properties, or fake search responses are used.

```
Guest Browser
     │
     ▼
URL State (/search?destination=...&minPrice=...)
     │
     ▼
Route Handler: GET /api/search
     │
     ▼
Rate Limiter (searchRateLimiter: 60 req/min/IP)
     │
     ▼
Zod Input Validation (searchParamsSchema)
     │
     ▼
Authoritative Data Layer (src/lib/data/search.ts)
     │
     ▼
PostgreSQL / Supabase Database
  - Filter: status = 'published' AND deleted_at IS NULL
  - ILIKE: city, state, country, title
  - Numeric bounds: price_per_night, guests, bedrooms, beds, bathrooms
  - Relational AND semantics: listing_amenities -> amenities
  - Bounded Pagination: LIMIT 1..50, OFFSET
     │
     ▼
Public Listing Cards Response (Zero Private Data)
```

---

## 2. Search URL Contract

Search state is authoritative in URL search parameters, ensuring that every search view is shareable, bookmarkable, and fully compatible with browser refresh and back/forward history.

### Query Parameters

| Parameter | Type | Default | Constraints | Description |
|---|---|---|---|---|
| `destination` | string | `""` | Max 100 chars, sanitized | Matches city, state, country, or title |
| `checkIn` | string | `""` | YYYY-MM-DD | Intended arrival date |
| `checkOut` | string | `""` | YYYY-MM-DD > checkIn | Intended departure date |
| `adults` | integer | `1` | 1..30 | Adult guest count (min 1) |
| `children` | integer | `0` | 0..20 | Child guest count (ages 2–12) |
| `infants` | integer | `0` | 0..10 | Infant guest count (under 2) |
| `pets` | integer | `0` | 0..10 | Accompanying service/pet animals |
| `minPrice` | number | `undefined` | >= 0 | Minimum nightly price (USD) |
| `maxPrice` | number | `undefined` | >= minPrice | Maximum nightly price (USD) |
| `propertyType` | string | `undefined` | Max 50 chars | e.g. "Entire villa", "House", "Cabin" |
| `bedrooms` | integer | `undefined` | >= 0 | Minimum bedroom count |
| `beds` | integer | `undefined` | >= 0 | Minimum bed count |
| `bathrooms` | number | `undefined` | >= 0 | Minimum bathroom count |
| `amenities` | string | `""` | Comma-separated | e.g. `wifi,pool,hot_tub` |
| `rating` | number | `undefined` | 1.0..5.0 | Minimum average review score |
| `sortBy` | string | `"recommended"` | Fixed allowlist | Sorting strategy |
| `page` | integer | `1` | >= 1 | Result page offset |
| `limit` | integer | `20` | 1..50 | Results per page (bounded) |

### Sorting Allowlist

Only explicitly permitted sort keys are accepted:
- `recommended`: Default sorting ordered by listing creation / relevance.
- `price_asc`: Lowest nightly price first.
- `price_desc`: Highest nightly price first.
- `rating`: Highest average review rating first.
- `newest`: Most recently published listings first.

---

## 3. Database Indexes & Query Optimization

Migration `drizzle/0001_search_indexes.sql` was executed on the live PostgreSQL instance:

```sql
CREATE INDEX IF NOT EXISTS "listings_status_idx" ON "listings" ("status");
CREATE INDEX IF NOT EXISTS "listings_city_idx" ON "listings" ("city");
CREATE INDEX IF NOT EXISTS "listings_price_idx" ON "listings" ("price_per_night");
CREATE INDEX IF NOT EXISTS "listings_guests_idx" ON "listings" ("guests");
CREATE INDEX IF NOT EXISTS "listings_property_type_idx" ON "listings" ("property_type");
CREATE INDEX IF NOT EXISTS "listings_created_at_idx" ON "listings" ("created_at");
```

### N+1 Query Prevention

Search queries execute in a single round-trip:
1. **Relational Query**: Fetches the listing, hero photo, secondary photos, amenities, and review ratings in one PostgREST operation with `{ count: "exact" }`.
2. **AND Amenities Semantics**: When filtering by multiple amenities (e.g. `wifi` AND `pool`), a dedicated indexed query on `listing_amenities` groups by `listing_id` and filters by `COUNT(DISTINCT key) = requiredCount`. If 0 listings match, an empty response is immediately returned without scanning all listings in memory.

---

## 4. API Endpoints

### `GET /api/search` (and alias `GET /api/listings/search`)

- **Authentication**: Public (no login required to search or view public stays).
- **Rate Limit**: 60 requests per minute per IP via `searchRateLimiter`.
- **Validation**: Strict runtime validation with `searchParamsSchema`. Malformed queries, invalid dates, or invalid sorts return `422 Unprocessable Entity` with standard error format:
  ```json
  {
    "error": {
      "code": "VALIDATION_ERROR",
      "message": "sortBy: Invalid enum value..."
    }
  }
  ```
- **Response Format**:
  ```json
  {
    "data": [
      {
        "id": "b0000000-0000-0000-0000-000000000001",
        "title": "The Glass House — Modern Alpine Sanctuary with Panoramic Valley Views",
        "subtitle": "Entire villa in Aspen, Colorado, United States",
        "propertyType": "Entire villa",
        "city": "Aspen",
        "state": "Colorado",
        "country": "United States",
        "guests": 8,
        "bedrooms": 4,
        "beds": 5,
        "bathrooms": 3.5,
        "pricePerNight": 650,
        "currency": "USD",
        "rating": 5.0,
        "reviewsCount": 4,
        "heroPhotoUrl": "https://images.unsplash.com/photo-...",
        "photos": ["https://images.unsplash.com/photo-..."],
        "amenityKeys": ["wifi", "pool", "kitchen", "hot_tub"],
        "createdAt": "2026-09-09T17:51:34.790703+00:00"
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 1,
      "totalPages": 1
    }
  }
  ```

---

## 5. Security & Data Minimization

- **Public Stays Only**: Enforces `status = 'published'` and `deleted_at IS NULL`. Drafts, suspended, or archived listings are excluded.
- **Data Minimization**: Search responses omit internal IDs, host phone/email, payment secrets, user auth records, and audit logs.
- **SQL Injection Prevention**: No direct SQL interpolation; parameter binding and Drizzle/PostgREST query builders strictly sanitize all inputs.
- **Bounded Resource Usage**: Pagination limits are capped at 50 per request to protect against denial-of-service queries.

---

## 6. Route Architecture & Backward Compatibility

- `/search`: Discovery search page with interactive filter modal and search bar.
- `/listing/[id]`: Dynamic listing detail route rendering the full property showcase.
- `/`: Compatibility route preserved for the seeded Aspen Glass House listing (`b0000000-0000-0000-0000-000000000001`), ensuring all Stage 0 baseline tests remain 100% green.

---

## 7. Deferred Boundaries

Per the Stage 2 specification, the following capabilities belong to subsequent stages:
- **Interactive Map Engine**: Mapbox/Leaflet coordinate bounds filtering is deferred to Stage 4.
- **Authoritative Date-Based Availability Engine**: Full exclusion-constraint calendar scheduling and blocked date verification is deferred to Stage 5.
- **Authoritative Dynamic Pricing Engine**: Seasonal rates, weekend surcharges, and date-based price quotes are deferred to Stage 6.
