# Airbnb Clone — System Architecture & Project Plan
Playpower Labs take-home task

---

## 1. Scope Recap

Two deliverables are required from this document's project:
1. **The clone app itself** — a desktop-only, pixel-perfect reproduction of one Airbnb listing page (https://airbnb-clone-umber-two.vercel.app), including two overlays: Photo Tour and Lightbox.
2. **A separate production-scale architecture diagram** — how a *real* Airbnb-like marketplace would scale (this doc's §8 is the written basis for that diagram; the diagram itself is exported separately as image/PDF).

These are different problems: the clone is a fidelity exercise, the diagram is a systems-design exercise. Keep them decoupled in explanation, even though the clone's stack is a scaled-down instance of the diagram.

---

## 2. Chosen Stack & Why

| Layer | Choice | Rationale |
|---|---|---|
| Framework | Next.js (App Router) + TypeScript | File-based routing for the 3 views, RSC for fast initial paint of static listing content, good Vercel deploy story |
| Styling | Tailwind CSS + shadcn/ui | shadcn gives accessible, unstyled-by-default primitives (Dialog, Popover, Carousel) that are fast to re-skin to match a specific reference pixel-for-pixel, instead of fighting a pre-styled component lib |
| Icons | Lucide React | Matches Airbnb's clean line-icon style closely; swap per-icon only where a Lucide glyph doesn't match reference |
| Data layer | Supabase (Postgres) + Drizzle ORM | Typed schema, migrations, single hosted Postgres instance — enough for one listing's relational data without hand-rolling a backend |
| Server state | TanStack Query | Caching/loading/error states for listing, photos, reviews fetches |
| Auth | Supabase Auth | Only needed if Save/Share or booking actions are gated; otherwise stubbed — decide in §5 |
| Media | Supabase Storage | Hosts listing photos referenced by the Drizzle `photos` table |
| Maps | Mapbox | Location section pin/static map |
| Forms | React Hook Form + Zod | Guest counter, date range, any booking-adjacent form validated with a typed schema |
| Dates | date-fns | Formatting/range math for the date picker |
| Hosting | Vercel | Matches reference's own hosting; trivial CI/CD |

---

## 3. View / Route Structure

```
app/
  layout.tsx                 # root layout, fonts, providers (QueryClient, theme)
  page.tsx                   # redirects to /listing/[id] or hardcodes the single listing
  listing/[id]/
    page.tsx                 # Listing Page (server component, fetches listing + photos)
    @modal/                  # parallel route slots (optional) or client-state driven overlays
  loading.tsx
  error.tsx
```

Given there's exactly **one** listing to clone, routing can be simplified to a single static route (`/`) with the listing `id` hardcoded in a seed — avoid over-engineering a multi-listing catalog the assignment doesn't ask for.

**Overlay strategy:** Photo Tour and Lightbox are not separate pages — they are client-side overlays driven by URL query state (e.g. `?photos=open` / `?photos=open&photo=4`) so that:
- Back/forward browser behavior matches typical Airbnb UX
- Deep-linking to a specific photo is possible
- Focus/scroll restoration on close is simpler to reason about (state is derived from the URL, not ad hoc booleans)

Implementation: `useSearchParams` + `useRouter` (shallow push/replace) driving `Dialog`/`Sheet`-style shadcn overlays.

---

## 4. Component Breakdown

```
components/
  listing/
    ListingHeader.tsx         # title, share/save icons
    PhotoGrid.tsx              # 5-tile hero grid, opens PhotoTour/Lightbox
    ListingSummary.tsx         # subtitle + stats line
    HostBadge.tsx
    HighlightsRow.tsx
    Description.tsx            # show more/less, height-animated
    AmenitiesSection.tsx
    LocationMap.tsx            # Mapbox wrapper
    ReviewsSection.tsx
    BookingCard.tsx             # sticky sidebar: price, dates, guest selector, reserve
      GuestSelector.tsx
      DateRangePicker.tsx
  overlays/
    PhotoTour.tsx               # full-screen grouped photo grid
    Lightbox.tsx                 # single-photo viewer w/ prev/next, keyboard nav
  ui/                            # shadcn primitives (Dialog, Button, Popover, etc.)
```

Each overlay is a **controlled** component: it receives `open`, `activePhotoIndex`, and callbacks — no internal fetch of its own. Photos are fetched once at the Listing Page level (React Query) and passed down/read from cache, so switching between grid → tour → lightbox never re-fetches.

---

## 5. Data Model (Drizzle / Supabase Postgres)

```
listings
  id, title, subtitle, type, location, description,
  guests, bedrooms, beds, bathrooms, price_per_night,
  host_id, created_at

photos
  id, listing_id (fk), storage_path, room_label, caption,
  display_order, is_hero

hosts
  id, name, avatar_url, bio, is_superhost

amenities
  id, listing_id (fk), icon_key, label, category

reviews          # only if reference page shows them
  id, listing_id (fk), author_name, avatar_url, rating,
  comment, created_at
```

Photos ordering (`display_order`) and `room_label` drive the Photo Tour's grouped sections directly — no client-side re-grouping logic needed.

For this single-listing clone, seeding is a one-time script (`db/seed.ts`) rather than an admin UI.

---

## 6. State Management Summary

| State | Owner |
|---|---|
| Listing/photos/amenities/reviews (server data) | TanStack Query, hydrated from a server component initial fetch |
| Photo Tour open/closed, active lightbox index | URL search params (`useSearchParams`) |
| Description expanded/collapsed, guest counter, date range | Local component state (`useState`) — ephemeral, not worth lifting |
| Booking form (guest count, dates) | React Hook Form + Zod resolver |
| Auth session (if implemented) | Supabase Auth client + React context |

---

## 7. Animation & Accessibility Notes

- Match reference transition **durations/easings** via devtools (Elements → Animations panel or Performance tab) rather than guessing — note the exact `ms` and easing curve found, record it here once discovered.
- Overlays built on shadcn `Dialog` (Radix underneath) get focus trap, `Esc`-to-close, and scroll lock for free — verify they still match the reference's specific entrance/exit animation (Radix's defaults may need overriding with custom Tailwind `data-[state=]` animations).
- Lightbox keyboard nav (`←`/`→`) implemented via a `keydown` listener scoped to the Dialog while mounted; remove listener on unmount to avoid leaks.
- Focus restoration: store `document.activeElement` before opening an overlay, restore it on close (Radix Dialog does this by default — confirm behavior matches, don't assume).

---

## 8. Production-Scale Architecture (for the separate diagram)

This section is the narrative backing for the diagram deliverable — a real, multi-listing, multi-region Airbnb-like marketplace, not this clone.

**Frontend**
- Next.js on Vercel (or equivalent edge platform) for static/ISR listing pages — listing pages are read-heavy and cache well; ISR/On-demand revalidation on host edits.
- CDN-fronted static assets; images served through an image CDN (e.g. Cloudinary/Imgix or Supabase Storage behind a CDN) with responsive `srcset` variants generated at upload time.

**Backend**
- Stateless API layer (Node/NestJS or similar) behind a load balancer, horizontally scaled, split by bounded context as it grows: Listings service, Booking service, Reviews service, Search service.
- Read replicas for Postgres to absorb listing-page read traffic; primary handles writes (bookings, new listings).

**Search**
- Dedicated search index (Elasticsearch/OpenSearch or a managed service like Algolia) for geo + text + filter queries — Postgres full-text search doesn't scale well to Airbnb-scale faceted/geo search. Index updated via CDC (change-data-capture) or an outbox pattern from the Listings service, not synchronous dual-writes.

**Storage**
- Object storage (S3-compatible) for photos, tiered/lifecycle-managed; metadata (paths, ordering, labels) stays relational for query-ability.

**Caching**
- Redis (or equivalent) in front of hot read paths: listing detail, availability calendar, search facets.

**Deployment**
- Multi-region deployment for latency-sensitive markets; database primary in one region with read replicas near major traffic regions; blue/green or canary deploys via CI/CD (GitHub Actions → Vercel/K8s).
- Observability: centralized logging, tracing (OpenTelemetry), and alerting on booking-critical paths.

*(This narrative should be redrawn as a labeled box-and-arrow diagram in Excalidraw/Lucidchart for the actual submission — this section is the content outline, not the diagram itself.)*

---

## 9. Build Phases (suggested order)

1. **Scaffold**: Next.js + TS + Tailwind + shadcn init, Supabase project, Drizzle schema + seed script for the one reference listing.
2. **Static fidelity pass**: Listing Page markup/styling matched to reference with zero interactivity — get layout, spacing, typography, colors pixel-accurate first.
3. **Interactivity pass**: hover states, Show more/less, guest selector, date picker, sticky booking card.
4. **Photo Tour**: grouped gallery overlay, open/close, scroll behavior.
5. **Lightbox**: prev/next, keyboard nav, focus trap, transitions.
6. **Accessibility pass**: keyboard-only walkthrough of all three views, aria-labels, focus order, contrast check.
7. **Animation polish**: match measured durations/easings from reference.
8. **AI workflow artifacts**: finalize sub-agent/skill configs used, compile prompt log.
9. **Architecture diagram**: draw and export §8 as a standalone image/PDF.
10. **Packaging**: zip code + diagram, final reference-vs-clone screenshot diff, submit per emailed instructions.

---

## 10. Explicit Descope / Assumptions Log

Keep this updated as decisions are made so grading questions ("why doesn't X work") have a documented answer rather than looking like an oversight:

- [ ] Mobile responsiveness — explicitly out of scope per assignment
- [ ] Real payment/booking flow — likely UI-only unless reference demonstrates a real flow
- [ ] Multi-listing catalog/search — out of scope; single hardcoded listing only
- [ ] Auth — implemented only if Save/Share requires a logged-in state in the reference; otherwise stubbed
- [ ] (add more as you hit reference behaviors that are ambiguous or intentionally simplified)
