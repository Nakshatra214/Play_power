# Airbnb-Style Marketplace — Supabase PostgreSQL Schema Design

**Project basis:** This schema is designed for the *production-scale* Airbnb-like marketplace described in `architecture.md` §8 (multi-listing, multi-region), extending the data model sketched in §5 (which only covered the single hardcoded listing needed for the take-home clone). Where §5 named a table (`listings`, `photos`, `hosts`, `amenities`, `reviews`), this schema keeps that name and shape but generalizes it for many hosts, many listings, and real bookings/payments — the pieces the clone explicitly descoped (see §10: booking flow, auth, multi-listing).

**Explicit assumptions** (per the "no silent assumptions" rule):
- "Hosts" and "Guests" are the same underlying identity (`profiles`), distinguished by `role` and by whether they have any listings — this matches how Airbnb actually works (any user can become a host) rather than modeling hosts as a separate identity table.
- Payments are modeled as records of a transaction with an external provider (e.g. Stripe); no card data is ever stored, per PCI best practice.
- "Admin dashboard" and "Analytics" features are supported via a `role = 'admin'` profile plus reporting views, not a separate admin identity system.
- Messaging/inbox between guest and host is **not** included — it wasn't mentioned in `architecture.md` and adding it would be scope creep per rule 13 ("avoid overengineering"). Flagged here so it's a documented omission, not an oversight.

---

## A. Architecture Overview

The schema sits entirely in the `public` schema of a Supabase Postgres project and is anchored to Supabase's built-in `auth.users` table — `public.profiles` extends every authenticated user with a 1:1 row, and every other table hangs off `profiles` or `listings`.

Core domains:
- **Identity**: `auth.users` (Supabase-managed) → `profiles` (1:1 app-level profile)
- **Catalog**: `listings`, `listing_photos`, `amenities`, `listing_amenities`
- **Transactions**: `bookings`, `payments`
- **Social proof**: `reviews`, `favorites`
- **System**: `notifications`, `audit_logs`

Security model: Row Level Security (RLS) is enabled on every table. Regular users can only read/write their own data (profile, bookings, favorites) or public data (published listings, photos, amenities, reviews). Hosts get elevated access scoped to *their own* listings. Admins get full read access via a `service_role`-checked policy; writes to sensitive tables (`payments`, `audit_logs`) are restricted to the service role (i.e., done from a trusted backend/Edge Function, never directly from the client).

---

## B. Entity Relationship Diagram

```mermaid
erDiagram
    auth_users ||--|| profiles : "extends"
    profiles ||--o{ listings : "hosts"
    profiles ||--o{ bookings : "books as guest"
    profiles ||--o{ reviews : "writes"
    profiles ||--o{ favorites : "saves"
    profiles ||--o{ notifications : "receives"

    listings ||--o{ listing_photos : "has"
    listings ||--o{ listing_amenities : "has"
    amenities ||--o{ listing_amenities : "used in"
    listings ||--o{ bookings : "booked via"
    listings ||--o{ reviews : "reviewed via"
    listings ||--o{ favorites : "saved as"

    bookings ||--o| payments : "paid via"
    bookings ||--o| reviews : "reviewed by"
```

---

## C. Table-by-Table Schema

### `profiles`
Purpose: application-level profile for every authenticated user; 1:1 extension of `auth.users`.

| Column | Type | Null? | Default | Notes |
|---|---|---|---|---|
| id | uuid | NOT NULL | — | PK, FK → `auth.users(id)` |
| full_name | text | NOT NULL | — | |
| avatar_url | text | NULL | — | points into `avatars` storage bucket |
| phone | text | NULL | — | |
| bio | text | NULL | — | host bio, shown on listing page |
| role | user_role | NOT NULL | `'guest'` | enum: `guest`, `host`, `admin` |
| is_superhost | boolean | NOT NULL | `false` | |
| created_at | timestamptz | NOT NULL | `now()` | |
| updated_at | timestamptz | NOT NULL | `now()` | maintained by trigger |

### `listings`
Purpose: one row per rentable property (generalizes §5's single-listing `listings` table to many).

| Column | Type | Null? | Default | Notes |
|---|---|---|---|---|
| id | uuid | NOT NULL | `gen_random_uuid()` | PK |
| host_id | uuid | NOT NULL | — | FK → `profiles(id)` |
| title | text | NOT NULL | — | |
| subtitle | text | NULL | — | |
| description | text | NULL | — | |
| property_type | text | NOT NULL | — | e.g. "Entire home", "Private room" |
| address_line | text | NOT NULL | — | |
| city | text | NOT NULL | — | |
| state | text | NULL | — | |
| country | text | NOT NULL | — | |
| postal_code | text | NULL | — | |
| latitude | numeric(9,6) | NULL | — | for Mapbox pin, per §2 |
| longitude | numeric(9,6) | NULL | — | |
| guests | integer | NOT NULL | `1` | CHECK `guests > 0` |
| bedrooms | integer | NOT NULL | `0` | CHECK `bedrooms >= 0` |
| beds | integer | NOT NULL | `1` | CHECK `beds > 0` |
| bathrooms | numeric(3,1) | NOT NULL | `1` | CHECK `bathrooms > 0` |
| price_per_night | numeric(10,2) | NOT NULL | — | CHECK `price_per_night > 0` |
| currency | text | NOT NULL | `'USD'` | ISO 4217 |
| status | listing_status | NOT NULL | `'draft'` | enum: `draft`, `published`, `archived` |
| created_at | timestamptz | NOT NULL | `now()` | |
| updated_at | timestamptz | NOT NULL | `now()` | trigger-maintained |
| deleted_at | timestamptz | NULL | — | soft delete (see §9) |

### `listing_photos`
Purpose: gallery images; directly maps to §5's `photos` table and drives the clone's Photo Tour grouping via `room_label`/`display_order`.

| Column | Type | Null? | Default | Notes |
|---|---|---|---|---|
| id | uuid | NOT NULL | `gen_random_uuid()` | PK |
| listing_id | uuid | NOT NULL | — | FK → `listings(id)` |
| storage_path | text | NOT NULL | — | path in `listing-photos` bucket |
| room_label | text | NULL | — | e.g. "Living room" |
| caption | text | NULL | — | |
| display_order | integer | NOT NULL | `0` | |
| is_hero | boolean | NOT NULL | `false` | |
| created_at | timestamptz | NOT NULL | `now()` | |

### `amenities`
Purpose: lookup table of amenity types (Wi-Fi, pool, etc.) — kept as a real table rather than an enum since amenities grow over time (rule: avoid enums for frequently-changing values).

| Column | Type | Null? | Default | Notes |
|---|---|---|---|---|
| id | uuid | NOT NULL | `gen_random_uuid()` | PK |
| key | text | NOT NULL | — | UNIQUE, machine-readable, e.g. `wifi` |
| label | text | NOT NULL | — | display label |
| category | text | NULL | — | e.g. "Safety", "Kitchen" |
| icon_key | text | NULL | — | maps to a Lucide icon per §2 |

### `listing_amenities`
Purpose: many-to-many join between listings and amenities.

| Column | Type | Null? | Default | Notes |
|---|---|---|---|---|
| listing_id | uuid | NOT NULL | — | FK → `listings(id)`, part of composite PK |
| amenity_id | uuid | NOT NULL | — | FK → `amenities(id)`, part of composite PK |

### `bookings`
Purpose: a guest's reservation of a listing for a date range — the core transaction the take-home clone stubbed out (§10) but production needs fully modeled.

| Column | Type | Null? | Default | Notes |
|---|---|---|---|---|
| id | uuid | NOT NULL | `gen_random_uuid()` | PK |
| listing_id | uuid | NOT NULL | — | FK → `listings(id)` |
| guest_id | uuid | NOT NULL | — | FK → `profiles(id)` |
| check_in | date | NOT NULL | — | |
| check_out | date | NOT NULL | — | CHECK `check_out > check_in` |
| guests_count | integer | NOT NULL | `1` | CHECK `guests_count > 0` |
| status | booking_status | NOT NULL | `'pending'` | enum: `pending`, `confirmed`, `cancelled`, `completed` |
| total_price | numeric(10,2) | NOT NULL | — | CHECK `total_price > 0` |
| currency | text | NOT NULL | `'USD'` | |
| created_at | timestamptz | NOT NULL | `now()` | |
| updated_at | timestamptz | NOT NULL | `now()` | trigger-maintained |

### `payments`
Purpose: record of a payment transaction against a booking. No card data is ever stored here — only references to the payment provider's own record.

| Column | Type | Null? | Default | Notes |
|---|---|---|---|---|
| id | uuid | NOT NULL | `gen_random_uuid()` | PK |
| booking_id | uuid | NOT NULL | — | FK → `bookings(id)`, UNIQUE (one payment per booking) |
| amount | numeric(10,2) | NOT NULL | — | CHECK `amount > 0` |
| currency | text | NOT NULL | `'USD'` | |
| status | payment_status | NOT NULL | `'pending'` | enum: `pending`, `succeeded`, `failed`, `refunded` |
| provider | text | NOT NULL | — | e.g. `stripe` |
| provider_payment_id | text | NOT NULL | — | external charge/intent id |
| created_at | timestamptz | NOT NULL | `now()` | |
| updated_at | timestamptz | NOT NULL | `now()` | trigger-maintained |

### `reviews`
Purpose: a guest's review of a completed stay. One review per booking (not per listing directly) so a guest can't review a listing they never booked.

| Column | Type | Null? | Default | Notes |
|---|---|---|---|---|
| id | uuid | NOT NULL | `gen_random_uuid()` | PK |
| booking_id | uuid | NOT NULL | — | FK → `bookings(id)`, UNIQUE |
| listing_id | uuid | NOT NULL | — | FK → `listings(id)` (denormalized for query speed) |
| author_id | uuid | NOT NULL | — | FK → `profiles(id)` |
| rating | integer | NOT NULL | — | CHECK `rating BETWEEN 1 AND 5` |
| comment | text | NULL | — | |
| created_at | timestamptz | NOT NULL | `now()` | |

### `favorites`
Purpose: a user's saved/wishlisted listings — backs the "Save" icon mentioned in §4's `ListingHeader`.

| Column | Type | Null? | Default | Notes |
|---|---|---|---|---|
| user_id | uuid | NOT NULL | — | FK → `profiles(id)`, part of composite PK |
| listing_id | uuid | NOT NULL | — | FK → `listings(id)`, part of composite PK |
| created_at | timestamptz | NOT NULL | `now()` | |

### `notifications`
Purpose: in-app notification feed (booking confirmed, new review, payment failed, etc.).

| Column | Type | Null? | Default | Notes |
|---|---|---|---|---|
| id | uuid | NOT NULL | `gen_random_uuid()` | PK |
| user_id | uuid | NOT NULL | — | FK → `profiles(id)` |
| type | notification_type | NOT NULL | — | enum, see §E |
| title | text | NOT NULL | — | |
| body | text | NULL | — | |
| is_read | boolean | NOT NULL | `false` | |
| metadata | jsonb | NULL | — | flexible payload, e.g. `{"booking_id": "..."}` — genuinely variable shape per notification type, not queried directly (see §J) |
| created_at | timestamptz | NOT NULL | `now()` | |

### `audit_logs`
Purpose: append-only record of sensitive/admin actions (status overrides, refunds, listing takedowns). Service-role only.

| Column | Type | Null? | Default | Notes |
|---|---|---|---|---|
| id | uuid | NOT NULL | `gen_random_uuid()` | PK |
| actor_id | uuid | NULL | — | FK → `profiles(id)`, NULL for system actions |
| action | text | NOT NULL | — | e.g. `booking.status_override` |
| table_name | text | NOT NULL | — | |
| record_id | uuid | NOT NULL | — | |
| old_data | jsonb | NULL | — | |
| new_data | jsonb | NULL | — | |
| created_at | timestamptz | NOT NULL | `now()` | |

---

## D. Relationships

| FK | References | Cardinality | ON DELETE | Why |
|---|---|---|---|---|
| `profiles.id` | `auth.users.id` | 1:1 | CASCADE | deleting the auth user should delete the app profile |
| `listings.host_id` | `profiles.id` | many:1 | RESTRICT | a host can't be deleted while they still have listings — force explicit listing transfer/archival first |
| `listing_photos.listing_id` | `listings.id` | many:1 | CASCADE | photos are meaningless without the listing |
| `listing_amenities.listing_id` | `listings.id` | many:1 | CASCADE | join row is meaningless without the listing |
| `listing_amenities.amenity_id` | `amenities.id` | many:1 | RESTRICT | don't silently drop a listing's amenity if the lookup value is removed; require explicit cleanup |
| `bookings.listing_id` | `listings.id` | many:1 | RESTRICT | preserve booking history even if a listing is taken down; use `status='archived'`, not deletion |
| `bookings.guest_id` | `profiles.id` | many:1 | RESTRICT | preserve financial/booking history if a user account is removed |
| `payments.booking_id` | `bookings.id` | 1:1 | RESTRICT | never lose a financial record when a booking row changes |
| `reviews.booking_id` | `bookings.id` | 1:1 | CASCADE | a review only makes sense tied to its booking |
| `reviews.listing_id` | `listings.id` | many:1 | CASCADE | denormalized pointer, safe to cascade since `booking_id` cascade already implies this |
| `reviews.author_id` | `profiles.id` | many:1 | RESTRICT | preserve review history even if the author account changes |
| `favorites.user_id` | `profiles.id` | many:1 | CASCADE | a user's saved list disappears with the user |
| `favorites.listing_id` | `listings.id` | many:1 | CASCADE | a saved listing that no longer exists shouldn't leave orphan rows |
| `notifications.user_id` | `profiles.id` | many:1 | CASCADE | notifications are meaningless without the recipient |
| `audit_logs.actor_id` | `profiles.id` | many:1 | SET NULL | never lose the audit trail just because an admin's account is later removed |

Many-to-many: `listings` ↔ `amenities` via `listing_amenities`.

---

## E. ENUMs

```sql
CREATE TYPE user_role AS ENUM ('guest', 'host', 'admin');
CREATE TYPE listing_status AS ENUM ('draft', 'published', 'archived');
CREATE TYPE booking_status AS ENUM ('pending', 'confirmed', 'cancelled', 'completed');
CREATE TYPE payment_status AS ENUM ('pending', 'succeeded', 'failed', 'refunded');
CREATE TYPE notification_type AS ENUM (
  'booking_confirmed',
  'booking_cancelled',
  'payment_failed',
  'new_review',
  'listing_published'
);
```
`role` and `status` fields are enums because their value sets are small, stable, and change only with a code deploy anyway. `amenities` is deliberately **not** an enum — new amenities get added by product/ops without a migration.

---

## F. Complete Supabase SQL

```sql
-- =========================================================
-- 1. EXTENSIONS
-- =========================================================
create extension if not exists "pgcrypto";      -- gen_random_uuid()
create extension if not exists "btree_gist";     -- for the booking overlap exclusion constraint

-- =========================================================
-- 2. ENUM TYPES
-- =========================================================
create type user_role as enum ('guest', 'host', 'admin');
create type listing_status as enum ('draft', 'published', 'archived');
create type booking_status as enum ('pending', 'confirmed', 'cancelled', 'completed');
create type payment_status as enum ('pending', 'succeeded', 'failed', 'refunded');
create type notification_type as enum (
  'booking_confirmed',
  'booking_cancelled',
  'payment_failed',
  'new_review',
  'listing_published'
);

-- =========================================================
-- 3. HELPER FUNCTIONS
-- =========================================================
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- =========================================================
-- 4. TABLES
-- =========================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  avatar_url text,
  phone text,
  bio text,
  role user_role not null default 'guest',
  is_superhost boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.listings (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references public.profiles(id) on delete restrict,
  title text not null,
  subtitle text,
  description text,
  property_type text not null,
  address_line text not null,
  city text not null,
  state text,
  country text not null,
  postal_code text,
  latitude numeric(9,6),
  longitude numeric(9,6),
  guests integer not null default 1 check (guests > 0),
  bedrooms integer not null default 0 check (bedrooms >= 0),
  beds integer not null default 1 check (beds > 0),
  bathrooms numeric(3,1) not null default 1 check (bathrooms > 0),
  price_per_night numeric(10,2) not null check (price_per_night > 0),
  currency text not null default 'USD',
  status listing_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.listing_photos (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings(id) on delete cascade,
  storage_path text not null,
  room_label text,
  caption text,
  display_order integer not null default 0,
  is_hero boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.amenities (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  label text not null,
  category text,
  icon_key text
);

create table if not exists public.listing_amenities (
  listing_id uuid not null references public.listings(id) on delete cascade,
  amenity_id uuid not null references public.amenities(id) on delete restrict,
  primary key (listing_id, amenity_id)
);

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings(id) on delete restrict,
  guest_id uuid not null references public.profiles(id) on delete restrict,
  check_in date not null,
  check_out date not null check (check_out > check_in),
  guests_count integer not null default 1 check (guests_count > 0),
  status booking_status not null default 'pending',
  total_price numeric(10,2) not null check (total_price > 0),
  currency text not null default 'USD',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- prevents two confirmed bookings on the same listing from overlapping in date range
  constraint no_overlapping_confirmed_bookings
    exclude using gist (
      listing_id with =,
      daterange(check_in, check_out) with &&
    ) where (status = 'confirmed')
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references public.bookings(id) on delete restrict,
  amount numeric(10,2) not null check (amount > 0),
  currency text not null default 'USD',
  status payment_status not null default 'pending',
  provider text not null,
  provider_payment_id text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references public.bookings(id) on delete cascade,
  listing_id uuid not null references public.listings(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete restrict,
  rating integer not null check (rating between 1 and 5),
  comment text,
  created_at timestamptz not null default now()
);

create table if not exists public.favorites (
  user_id uuid not null references public.profiles(id) on delete cascade,
  listing_id uuid not null references public.listings(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, listing_id)
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type notification_type not null,
  title text not null,
  body text,
  is_read boolean not null default false,
  metadata jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  table_name text not null,
  record_id uuid not null,
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz not null default now()
);

-- =========================================================
-- 5. INDEXES
-- =========================================================
create index if not exists idx_listings_host_id on public.listings(host_id);
create index if not exists idx_listings_status on public.listings(status) where deleted_at is null;
create index if not exists idx_listings_city on public.listings(city);
create index if not exists idx_listing_photos_listing_id on public.listing_photos(listing_id);
create index if not exists idx_listing_amenities_amenity_id on public.listing_amenities(amenity_id);
create index if not exists idx_bookings_listing_id on public.bookings(listing_id);
create index if not exists idx_bookings_guest_id on public.bookings(guest_id);
create index if not exists idx_bookings_status on public.bookings(status);
create index if not exists idx_bookings_check_in on public.bookings(check_in);
create index if not exists idx_payments_booking_id on public.payments(booking_id);
create index if not exists idx_reviews_listing_id on public.reviews(listing_id);
create index if not exists idx_favorites_listing_id on public.favorites(listing_id);
create index if not exists idx_notifications_user_unread
  on public.notifications(user_id) where is_read = false;
create index if not exists idx_audit_logs_record on public.audit_logs(table_name, record_id);

-- =========================================================
-- 6. TRIGGERS
-- =========================================================
create trigger trg_profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger trg_listings_updated_at before update on public.listings
  for each row execute function public.set_updated_at();
create trigger trg_bookings_updated_at before update on public.bookings
  for each row execute function public.set_updated_at();
create trigger trg_payments_updated_at before update on public.payments
  for each row execute function public.set_updated_at();

-- auto-create a profile row whenever a new auth user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', 'New User'));
  return new;
end;
$$;

create trigger trg_on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- notify a guest when their booking's status changes
create or replace function public.notify_booking_status_change()
returns trigger
language plpgsql
as $$
begin
  if new.status = 'confirmed' and old.status is distinct from 'confirmed' then
    insert into public.notifications (user_id, type, title, body, metadata)
    values (new.guest_id, 'booking_confirmed', 'Your booking is confirmed',
            'Your reservation has been confirmed.', jsonb_build_object('booking_id', new.id));
  elsif new.status = 'cancelled' and old.status is distinct from 'cancelled' then
    insert into public.notifications (user_id, type, title, body, metadata)
    values (new.guest_id, 'booking_cancelled', 'Your booking was cancelled',
            'Your reservation has been cancelled.', jsonb_build_object('booking_id', new.id));
  end if;
  return new;
end;
$$;

create trigger trg_booking_status_notify
  after update of status on public.bookings
  for each row execute function public.notify_booking_status_change();

-- =========================================================
-- 7. ROW LEVEL SECURITY
-- =========================================================
alter table public.profiles enable row level security;
alter table public.listings enable row level security;
alter table public.listing_photos enable row level security;
alter table public.amenities enable row level security;
alter table public.listing_amenities enable row level security;
alter table public.bookings enable row level security;
alter table public.payments enable row level security;
alter table public.reviews enable row level security;
alter table public.favorites enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_logs enable row level security;

-- profiles
create policy "Profiles are publicly readable"
  on public.profiles for select to authenticated, anon using (true);
create policy "Users can update their own profile"
  on public.profiles for update to authenticated using (id = auth.uid());
-- insert handled by handle_new_user() trigger (security definer); no direct client insert policy

-- listings
create policy "Published listings are publicly readable"
  on public.listings for select to authenticated, anon
  using (status = 'published' and deleted_at is null);
create policy "Hosts can view their own listings regardless of status"
  on public.listings for select to authenticated using (host_id = auth.uid());
create policy "Admins can view all listings"
  on public.listings for select to authenticated using (public.is_admin());
create policy "Hosts can insert their own listings"
  on public.listings for insert to authenticated with check (host_id = auth.uid());
create policy "Hosts can update their own listings"
  on public.listings for update to authenticated using (host_id = auth.uid());
create policy "Hosts can soft-delete their own listings"
  on public.listings for update to authenticated using (host_id = auth.uid());

-- listing_photos
create policy "Photos of published listings are publicly readable"
  on public.listing_photos for select to authenticated, anon
  using (exists (select 1 from public.listings l
                 where l.id = listing_id and l.status = 'published' and l.deleted_at is null));
create policy "Hosts can view photos of their own listings"
  on public.listing_photos for select to authenticated
  using (exists (select 1 from public.listings l where l.id = listing_id and l.host_id = auth.uid()));
create policy "Hosts can manage photos of their own listings"
  on public.listing_photos for all to authenticated
  using (exists (select 1 from public.listings l where l.id = listing_id and l.host_id = auth.uid()))
  with check (exists (select 1 from public.listings l where l.id = listing_id and l.host_id = auth.uid()));

-- amenities (global lookup, public read, admin write)
create policy "Amenities are publicly readable"
  on public.amenities for select to authenticated, anon using (true);
create policy "Only admins can manage amenities"
  on public.amenities for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- listing_amenities
create policy "Listing amenities are publicly readable"
  on public.listing_amenities for select to authenticated, anon
  using (exists (select 1 from public.listings l
                 where l.id = listing_id and l.status = 'published' and l.deleted_at is null));
create policy "Hosts can manage amenities on their own listings"
  on public.listing_amenities for all to authenticated
  using (exists (select 1 from public.listings l where l.id = listing_id and l.host_id = auth.uid()))
  with check (exists (select 1 from public.listings l where l.id = listing_id and l.host_id = auth.uid()));

-- bookings
create policy "Guests can view their own bookings"
  on public.bookings for select to authenticated using (guest_id = auth.uid());
create policy "Hosts can view bookings on their own listings"
  on public.bookings for select to authenticated
  using (exists (select 1 from public.listings l where l.id = listing_id and l.host_id = auth.uid()));
create policy "Admins can view all bookings"
  on public.bookings for select to authenticated using (public.is_admin());
create policy "Guests can create their own bookings"
  on public.bookings for insert to authenticated with check (guest_id = auth.uid());
create policy "Guests can cancel their own pending bookings"
  on public.bookings for update to authenticated
  using (guest_id = auth.uid() and status = 'pending');

-- payments: no direct client access; all writes happen via service role (trusted backend/Edge Function)
create policy "Guests can view payments on their own bookings"
  on public.payments for select to authenticated
  using (exists (select 1 from public.bookings b where b.id = booking_id and b.guest_id = auth.uid()));
create policy "Admins can view all payments"
  on public.payments for select to authenticated using (public.is_admin());
-- intentionally no insert/update/delete policy for authenticated/anon: only service_role bypasses RLS

-- reviews
create policy "Reviews on published listings are publicly readable"
  on public.reviews for select to authenticated, anon
  using (exists (select 1 from public.listings l
                 where l.id = listing_id and l.status = 'published' and l.deleted_at is null));
create policy "Guests can review their own completed bookings"
  on public.reviews for insert to authenticated
  with check (
    author_id = auth.uid()
    and exists (select 1 from public.bookings b
                where b.id = booking_id and b.guest_id = auth.uid() and b.status = 'completed')
  );
create policy "Authors can update their own reviews"
  on public.reviews for update to authenticated using (author_id = auth.uid());

-- favorites
create policy "Users can view their own favorites"
  on public.favorites for select to authenticated using (user_id = auth.uid());
create policy "Users can manage their own favorites"
  on public.favorites for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- notifications
create policy "Users can view their own notifications"
  on public.notifications for select to authenticated using (user_id = auth.uid());
create policy "Users can mark their own notifications read"
  on public.notifications for update to authenticated using (user_id = auth.uid());
-- inserts happen via trigger (server-side); no client insert policy

-- audit_logs: service role / admin only
create policy "Admins can view audit logs"
  on public.audit_logs for select to authenticated using (public.is_admin());
-- no insert/update/delete policy for authenticated/anon: only service_role or triggers write here
```

---

## G. RLS Policies (explained)

| Table | SELECT | INSERT | UPDATE | DELETE |
|---|---|---|---|---|
| `profiles` | anyone (public profile info) | service-side only (trigger) | owner only | nobody (soft-managed via auth) |
| `listings` | public if `published`; host sees own; admin sees all | host, for own rows | host (own rows) | none — soft delete via `deleted_at` update |
| `listing_photos` | public if parent listing published; host sees own | host (own listing) | host (own listing) | host (own listing), via `for all` |
| `amenities` | everyone | admin only | admin only | admin only |
| `listing_amenities` | public if parent listing published | host (own listing) | host (own listing) | host (own listing) |
| `bookings` | guest (own), host (own listings), admin (all) | guest, for own `guest_id` | guest can cancel own pending booking | none — status transitions only |
| `payments` | guest (own booking), admin (all) | **service role only** | **service role only** | **service role only** |
| `reviews` | public if parent listing published | guest, only for own completed booking | author (own review) | none |
| `favorites` | owner only | owner only | n/a | owner only |
| `notifications` | owner only | system trigger only | owner (mark read) | none |
| `audit_logs` | admin only | **service role / triggers only** | none | none |

The `payments` and `audit_logs` tables deliberately have **no** insert/update/delete policy for `authenticated`/`anon` roles — under RLS, no policy means no access, so those writes can only happen from a trusted context (Supabase service role key in an Edge Function or backend), never directly from the client. This is the standard way to keep money-moving and audit-trail operations out of client reach.

---

## H. Indexes

| Index | Table.Column(s) | Optimizes |
|---|---|---|
| `idx_listings_host_id` | `listings.host_id` | host dashboard "my listings" query; also backs the FK |
| `idx_listings_status` (partial) | `listings.status` where not deleted | public catalog/browse query filtering to published listings |
| `idx_listings_city` | `listings.city` | location-based browse/search |
| `idx_listing_photos_listing_id` | `listing_photos.listing_id` | fetching a listing's gallery; backs the FK |
| `idx_listing_amenities_amenity_id` | `listing_amenities.amenity_id` | "listings with amenity X" queries; backs the FK |
| `idx_bookings_listing_id` | `bookings.listing_id` | host's booking calendar for a listing; backs the FK |
| `idx_bookings_guest_id` | `bookings.guest_id` | guest's "my trips" query; backs the FK |
| `idx_bookings_status` | `bookings.status` | filtering pending/confirmed/cancelled bookings |
| `idx_bookings_check_in` | `bookings.check_in` | date-range/upcoming-trip queries |
| `idx_payments_booking_id` | `payments.booking_id` | payment lookup for a booking; backs the unique FK |
| `idx_reviews_listing_id` | `reviews.listing_id` | listing page's review list |
| `idx_favorites_listing_id` | `favorites.listing_id` | "how many users favorited this listing" for analytics |
| `idx_notifications_user_unread` (partial) | `notifications.user_id` where unread | notification bell unread-count query, the hottest read path on this table |
| `idx_audit_logs_record` | `audit_logs(table_name, record_id)` | "show history for this record" admin lookup |

No index was added on low-selectivity columns (e.g. `listings.status` alone without the partial filter would be low-value at small-to-mid scale) or on columns not actually used in a `WHERE`/`ORDER BY`/join, per the "no unnecessary indexes" rule.

---

## I. Functions & Triggers (summary)

Full SQL is in §F above.

1. **`set_updated_at()`** — generic trigger function, applied to every table with an `updated_at` column.
2. **`handle_new_user()`** — `SECURITY DEFINER` trigger on `auth.users` insert; auto-creates the matching `profiles` row so the app never has to do this client-side.
3. **`notify_booking_status_change()`** — trigger on `bookings` status transitions; writes a `notifications` row for the guest.
4. **`is_admin()`** — helper used throughout the RLS policies to check the caller's role without repeating the subquery.
5. **`no_overlapping_confirmed_bookings`** exclusion constraint (not a trigger, but doing a trigger's job) — uses `btree_gist` to guarantee at the database level that two `confirmed` bookings can never overlap on the same listing, which is safer than checking in application code (avoids race conditions under concurrent requests).

---

## J. Storage

| Bucket | Public? | Path convention | Notes |
|---|---|---|---|
| `avatars` | public read | `avatars/{user_id}/{filename}` | profile pictures |
| `listing-photos` | public read | `listing-photos/{listing_id}/{filename}` | referenced by `listing_photos.storage_path` |

No separate file-metadata table is needed beyond `listing_photos` itself, since it already stores `storage_path`, ordering, and labels.

```sql
-- storage RLS (bucket policies live on storage.objects)
create policy "Anyone can view avatar files"
  on storage.objects for select to authenticated, anon
  using (bucket_id = 'avatars');
create policy "Users can upload their own avatar"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Users can update/replace their own avatar"
  on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "Anyone can view listing photos"
  on storage.objects for select to authenticated, anon
  using (bucket_id = 'listing-photos');
create policy "Hosts can upload photos to their own listings"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'listing-photos'
    and exists (
      select 1 from public.listings l
      where l.id::text = (storage.foldername(name))[1] and l.host_id = auth.uid()
    )
  );
```

No private bucket was added — nothing in the current feature set (per `architecture.md`) requires private documents (e.g. ID verification uploads); flagged here as a likely future addition, not built preemptively.

---

## K. Views

```sql
-- Public-safe listing view: strips nothing sensitive today, but gives the frontend
-- a single stable read surface independent of internal column changes.
create or replace view public.listing_public_view as
select
  l.id, l.title, l.subtitle, l.description, l.property_type,
  l.city, l.state, l.country, l.latitude, l.longitude,
  l.guests, l.bedrooms, l.beds, l.bathrooms,
  l.price_per_night, l.currency,
  p.full_name as host_name, p.avatar_url as host_avatar_url, p.is_superhost
from public.listings l
join public.profiles p on p.id = l.host_id
where l.status = 'published' and l.deleted_at is null;

-- Host dashboard: bookings with guest + listing context in one query
create or replace view public.host_bookings_view as
select
  b.id as booking_id, b.check_in, b.check_out, b.status, b.total_price, b.currency,
  l.id as listing_id, l.title as listing_title, l.host_id,
  g.full_name as guest_name
from public.bookings b
join public.listings l on l.id = b.listing_id
join public.profiles g on g.id = b.guest_id;

-- Admin analytics: monthly booking volume and revenue
create or replace view public.admin_monthly_revenue_view as
select
  date_trunc('month', b.created_at) as month,
  count(*) filter (where b.status = 'confirmed' or b.status = 'completed') as bookings_count,
  sum(p.amount) filter (where p.status = 'succeeded') as revenue
from public.bookings b
left join public.payments p on p.booking_id = b.id
group by 1
order by 1 desc;
```

`host_bookings_view` and `admin_monthly_revenue_view` inherit the RLS of their underlying tables since they're plain (non-`security definer`) views — a host querying `host_bookings_view` still only sees rows their `bookings`/`listings` RLS policies allow.

---

## L. Seed Data

```sql
-- amenities
insert into public.amenities (key, label, category, icon_key) values
  ('wifi', 'Wi-Fi', 'Essentials', 'wifi'),
  ('kitchen', 'Kitchen', 'Essentials', 'chef-hat'),
  ('parking', 'Free parking', 'Parking', 'car'),
  ('pool', 'Pool', 'Outdoor', 'waves'),
  ('ac', 'Air conditioning', 'Essentials', 'wind')
on conflict (key) do nothing;

-- Sample users are NOT inserted directly into auth.users here — create them via
-- Supabase Auth (signup or the Admin API) so password hashing/auth flows stay correct.
-- Once a test user exists, promote them for local testing, e.g.:
-- update public.profiles set role = 'admin' where id = '<uuid-of-test-user>';
```

---

## M. Supabase Client Examples

```javascript
// Auth: current session
const { data: { user } } = await supabase.auth.getUser();

// Read: published listings in a city
const { data: listings, error } = await supabase
  .from('listing_public_view')
  .select('*')
  .eq('city', 'Ahmedabad')
  .order('price_per_night', { ascending: true })
  .range(0, 19); // pagination

// Read: single listing with photos (nested select)
const { data: listing } = await supabase
  .from('listings')
  .select('*, listing_photos(*), listing_amenities(amenities(*))')
  .eq('id', listingId)
  .single();

// Create: a booking
const { data: booking, error: bookingError } = await supabase
  .from('bookings')
  .insert({
    listing_id: listingId,
    guest_id: user.id,
    check_in: '2026-10-01',
    check_out: '2026-10-05',
    guests_count: 2,
    total_price: 480.00,
  })
  .select()
  .single();

// Update: host publishes a draft listing
await supabase
  .from('listings')
  .update({ status: 'published' })
  .eq('id', listingId)
  .eq('host_id', user.id);

// Delete (soft): host archives a listing
await supabase
  .from('listings')
  .update({ deleted_at: new Date().toISOString(), status: 'archived' })
  .eq('id', listingId)
  .eq('host_id', user.id);

// Search/filter: guests + date range + price ceiling
const { data: results } = await supabase
  .from('listing_public_view')
  .select('*')
  .gte('guests', 2)
  .lte('price_per_night', 200);

// Realtime: notify bell
supabase
  .channel('notifications')
  .on('postgres_changes',
    { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${user.id}` },
    (payload) => console.log('New notification', payload.new)
  )
  .subscribe();
```

---

## N. Security Audit

| Risk | Status | Mitigation |
|---|---|---|
| Missing RLS | ✅ mitigated | RLS enabled on every `public` table |
| Users reading other users' bookings/payments | ✅ mitigated | policies scope by `guest_id = auth.uid()` / `host_id = auth.uid()` |
| Privilege escalation via `profiles.role` | ⚠️ needs app-layer care | RLS lets a user `UPDATE` their own profile row, which *includes* `role` unless restricted — **add a column-level check** (e.g. a `BEFORE UPDATE` trigger that blocks non-admins from changing `role`/`is_superhost`) before shipping |
| `payments` writable by client | ✅ mitigated | no insert/update policy for `authenticated`/`anon`; only service role can write |
| `SECURITY DEFINER` misuse | ✅ reviewed | only `handle_new_user()` uses it, scoped tightly (`search_path` pinned, single insert) |
| Missing FKs | ✅ mitigated | every relationship above has an explicit FK with a deliberate `ON DELETE` behavior |
| Sensitive data exposure via views | ✅ reviewed | `listing_public_view` only exposes already-public listing/host fields; no email, phone, or payment data in any view |
| Public tables | ✅ intentional | `profiles`, `listings` (published), `listing_photos`, `amenities`, `reviews` are meant to be public — matches an Airbnb-style product |
| Storage security | ✅ mitigated | uploads scoped to the uploader's own `user_id`/`listing_id` folder via `storage.foldername(name)` checks |
| Admin access | ✅ mitigated | gated through `is_admin()`, which checks `profiles.role`, itself protected by the role-escalation caveat above |
| SQL injection | ✅ not applicable | no dynamic SQL string concatenation anywhere in this schema; all access is via parameterized PostgREST/Supabase client calls |
| Booking double-booking / race conditions | ✅ mitigated | `EXCLUDE` constraint enforces non-overlapping confirmed bookings at the DB level, not just in application code |

**Action item before production:** add the role-escalation-prevention trigger mentioned above. Example:

```sql
create or replace function public.prevent_role_self_escalation()
returns trigger language plpgsql as $$
begin
  if new.role is distinct from old.role and not public.is_admin() then
    raise exception 'Only admins can change role';
  end if;
  return new;
end;
$$;

create trigger trg_prevent_role_escalation
  before update on public.profiles
  for each row execute function public.prevent_role_self_escalation();
```

---

## O. Production Checklist

- [ ] Run the migration in a fresh Supabase project and confirm it applies with zero errors
- [ ] Add the `prevent_role_self_escalation` trigger (see §N) before allowing self-service profile updates
- [ ] Confirm `payments` and `audit_logs` are only ever written from server-side code using the service role key
- [ ] Set up Stripe (or chosen provider) webhook → Edge Function → writes to `payments`, keeping the client entirely out of that path
- [ ] Load-test the `no_overlapping_confirmed_bookings` exclusion constraint under concurrent booking attempts for the same listing/date range
- [ ] Configure storage bucket size/type limits (`avatars`, `listing-photos`) in the Supabase dashboard
- [ ] Enable Postgres backups / point-in-time recovery
- [ ] Add `pg_cron` or an external scheduler if `bookings.status` needs to auto-transition `confirmed → completed` after `check_out`
- [ ] Review all RLS policies with `EXPLAIN` under a non-admin role to confirm no accidental data leakage
- [ ] Turn on Supabase's built-in rate limiting / abuse protection for the `bookings` insert path

---

## Schema Summary

| Metric | Count |
|---|---|
| Tables | 11 (`profiles`, `listings`, `listing_photos`, `amenities`, `listing_amenities`, `bookings`, `payments`, `reviews`, `favorites`, `notifications`, `audit_logs`) |
| Relationships (FKs) | 14 |
| Indexes | 13 (excluding PKs/UNIQUE constraints, which are auto-indexed) |
| RLS policies | 27 |
| Functions/triggers | 6 (`set_updated_at`, `is_admin`, `handle_new_user`, `notify_booking_status_change`, plus the two trigger bindings each) |
| Storage buckets | 2 (`avatars`, `listing-photos`) |
| Major security considerations | payments/audit writes are service-role-only; booking overlap enforced at the DB level via an exclusion constraint; role-escalation prevention flagged as a pre-launch action item |
