-- =============================================================================
-- Airbnb-Style Marketplace — Supabase PostgreSQL Production Schema
-- File: schema.sql
-- Run this script directly in the Supabase SQL Editor.
-- =============================================================================

-- =============================================================================
-- 1. EXTENSIONS
-- =============================================================================
create extension if not exists "pgcrypto";      -- for gen_random_uuid()
create extension if not exists "btree_gist";     -- for booking overlap exclusion constraint

-- =============================================================================
-- 2. ENUM TYPES
-- =============================================================================
do $$
begin
  if not exists (select 1 from pg_type where typname = 'user_role') then
    create type public.user_role as enum ('guest', 'host', 'admin');
  end if;

  if not exists (select 1 from pg_type where typname = 'listing_status') then
    create type public.listing_status as enum ('draft', 'published', 'archived');
  end if;

  if not exists (select 1 from pg_type where typname = 'booking_status') then
    create type public.booking_status as enum ('pending', 'confirmed', 'cancelled', 'completed');
  end if;

  if not exists (select 1 from pg_type where typname = 'payment_status') then
    create type public.payment_status as enum ('pending', 'succeeded', 'failed', 'refunded');
  end if;

  if not exists (select 1 from pg_type where typname = 'notification_type') then
    create type public.notification_type as enum (
      'booking_confirmed',
      'booking_cancelled',
      'payment_failed',
      'new_review',
      'listing_published'
    );
  end if;
end $$;

-- =============================================================================
-- 3. HELPER FUNCTIONS & PROCEDURES
-- =============================================================================

-- Generic trigger function to maintain updated_at timestamps
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Security helper to verify if authenticated caller has 'admin' role
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- Role escalation prevention: normal users cannot elevate their own role
create or replace function public.prevent_role_self_escalation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (new.role is distinct from old.role or new.is_superhost is distinct from old.is_superhost) then
    if not public.is_admin() then
      raise exception 'Only administrators are authorized to modify user roles or superhost status';
    end if;
  end if;
  return new;
end;
$$;

-- Trigger function: auto-create a profile row when a new user signs up in auth.users
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, avatar_url, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', 'New User'),
    new.raw_user_meta_data->>'avatar_url',
    'guest'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

-- Trigger function: notify guest upon booking status transitions
create or replace function public.notify_booking_status_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = 'confirmed' and old.status is distinct from 'confirmed' then
    insert into public.notifications (user_id, type, title, body, metadata)
    values (
      new.guest_id,
      'booking_confirmed',
      'Your reservation is confirmed!',
      'Your reservation has been approved by the host.',
      jsonb_build_object('booking_id', new.id, 'listing_id', new.listing_id)
    );
  elsif new.status = 'cancelled' and old.status is distinct from 'cancelled' then
    insert into public.notifications (user_id, type, title, body, metadata)
    values (
      new.guest_id,
      'booking_cancelled',
      'Booking cancelled',
      'Your reservation has been cancelled.',
      jsonb_build_object('booking_id', new.id, 'listing_id', new.listing_id)
    );
  end if;
  return new;
end;
$$;

-- =============================================================================
-- 4. TABLES CREATION
-- =============================================================================

-- Profiles: 1:1 extension of Supabase auth.users
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  avatar_url text,
  phone text,
  bio text,
  role public.user_role not null default 'guest',
  is_superhost boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Listings: rentable properties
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
  bathrooms numeric(3,1) not null default 1.0 check (bathrooms > 0),
  price_per_night numeric(10,2) not null check (price_per_night > 0),
  currency text not null default 'USD',
  status public.listing_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- Listing Photos: gallery images grouped by room_label and ordered by display_order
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

-- Amenities lookup table
create table if not exists public.amenities (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  label text not null,
  category text,
  icon_key text
);

-- Many-to-many join between listings and amenities
create table if not exists public.listing_amenities (
  listing_id uuid not null references public.listings(id) on delete cascade,
  amenity_id uuid not null references public.amenities(id) on delete restrict,
  primary key (listing_id, amenity_id)
);

-- Bookings: reservations with DB-enforced overlap prevention
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings(id) on delete restrict,
  guest_id uuid not null references public.profiles(id) on delete restrict,
  check_in date not null,
  check_out date not null check (check_out > check_in),
  guests_count integer not null default 1 check (guests_count > 0),
  status public.booking_status not null default 'pending',
  total_price numeric(10,2) not null check (total_price > 0),
  currency text not null default 'USD',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Add exclusion constraint if not exists (using btree_gist)
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'no_overlapping_confirmed_bookings'
  ) then
    alter table public.bookings
      add constraint no_overlapping_confirmed_bookings
      exclude using gist (
        listing_id with =,
        daterange(check_in, check_out) with &&
      ) where (status = 'confirmed');
  end if;
end $$;

-- Payments: payment transactions against bookings (client cannot write directly)
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references public.bookings(id) on delete restrict,
  amount numeric(10,2) not null check (amount > 0),
  currency text not null default 'USD',
  status public.payment_status not null default 'pending',
  provider text not null,
  provider_payment_id text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Reviews: 1 review per booking
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references public.bookings(id) on delete cascade,
  listing_id uuid not null references public.listings(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete restrict,
  rating integer not null check (rating between 1 and 5),
  comment text,
  created_at timestamptz not null default now()
);

-- Favorites / Wishlist: user saved listings
create table if not exists public.favorites (
  user_id uuid not null references public.profiles(id) on delete cascade,
  listing_id uuid not null references public.listings(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, listing_id)
);

-- Notifications: user in-app activity feed
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type public.notification_type not null,
  title text not null,
  body text,
  is_read boolean not null default false,
  metadata jsonb,
  created_at timestamptz not null default now()
);

-- Audit Logs: append-only ledger for administrative/system events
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

-- =============================================================================
-- 5. PERFORMANCE INDEXES
-- =============================================================================
create index if not exists idx_listings_host_id on public.listings(host_id);
create index if not exists idx_listings_status on public.listings(status) where deleted_at is null;
create index if not exists idx_listings_city on public.listings(city);
create index if not exists idx_listing_photos_listing_id on public.listing_photos(listing_id);
create index if not exists idx_listing_photos_order on public.listing_photos(listing_id, display_order);
create index if not exists idx_listing_amenities_amenity_id on public.listing_amenities(amenity_id);
create index if not exists idx_bookings_listing_id on public.bookings(listing_id);
create index if not exists idx_bookings_guest_id on public.bookings(guest_id);
create index if not exists idx_bookings_status on public.bookings(status);
create index if not exists idx_bookings_check_in on public.bookings(check_in);
create index if not exists idx_payments_booking_id on public.payments(booking_id);
create index if not exists idx_reviews_listing_id on public.reviews(listing_id);
create index if not exists idx_favorites_listing_id on public.favorites(listing_id);
create index if not exists idx_notifications_user_unread on public.notifications(user_id) where is_read = false;
create index if not exists idx_audit_logs_record on public.audit_logs(table_name, record_id);

-- =============================================================================
-- 6. TRIGGERS
-- =============================================================================

-- Timestamp maintenance triggers
drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_listings_updated_at on public.listings;
create trigger trg_listings_updated_at
  before update on public.listings
  for each row execute function public.set_updated_at();

drop trigger if exists trg_bookings_updated_at on public.bookings;
create trigger trg_bookings_updated_at
  before update on public.bookings
  for each row execute function public.set_updated_at();

drop trigger if exists trg_payments_updated_at on public.payments;
create trigger trg_payments_updated_at
  before update on public.payments
  for each row execute function public.set_updated_at();

-- Role escalation protection trigger
drop trigger if exists trg_prevent_role_escalation on public.profiles;
create trigger trg_prevent_role_escalation
  before update on public.profiles
  for each row execute function public.prevent_role_self_escalation();

-- Auth user creation listener
drop trigger if exists trg_on_auth_user_created on auth.users;
create trigger trg_on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Booking state transition notification trigger
drop trigger if exists trg_booking_status_notify on public.bookings;
create trigger trg_booking_status_notify
  after update of status on public.bookings
  for each row execute function public.notify_booking_status_change();

-- =============================================================================
-- 7. ROW LEVEL SECURITY (RLS) POLICIES
-- =============================================================================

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

-- PROFILES
drop policy if exists "Profiles are publicly readable" on public.profiles;
create policy "Profiles are publicly readable"
  on public.profiles for select to authenticated, anon using (true);

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles for update to authenticated using (id = (select auth.uid()));

-- LISTINGS
drop policy if exists "Published listings are publicly readable" on public.listings;
create policy "Published listings are publicly readable"
  on public.listings for select to authenticated, anon
  using (status = 'published' and deleted_at is null);

drop policy if exists "Hosts can view their own listings regardless of status" on public.listings;
create policy "Hosts can view their own listings regardless of status"
  on public.listings for select to authenticated using (host_id = (select auth.uid()));

drop policy if exists "Admins can view all listings" on public.listings;
create policy "Admins can view all listings"
  on public.listings for select to authenticated using (public.is_admin());

drop policy if exists "Hosts can insert their own listings" on public.listings;
create policy "Hosts can insert their own listings"
  on public.listings for insert to authenticated with check (host_id = (select auth.uid()));

drop policy if exists "Hosts can update their own listings" on public.listings;
create policy "Hosts can update their own listings"
  on public.listings for update to authenticated using (host_id = (select auth.uid()));

-- LISTING PHOTOS
drop policy if exists "Photos of published listings are publicly readable" on public.listing_photos;
create policy "Photos of published listings are publicly readable"
  on public.listing_photos for select to authenticated, anon
  using (exists (
    select 1 from public.listings l
    where l.id = listing_id and l.status = 'published' and l.deleted_at is null
  ));

drop policy if exists "Hosts can view photos of their own listings" on public.listing_photos;
create policy "Hosts can view photos of their own listings"
  on public.listing_photos for select to authenticated
  using (exists (
    select 1 from public.listings l where l.id = listing_id and l.host_id = (select auth.uid())
  ));

drop policy if exists "Hosts can manage photos of their own listings" on public.listing_photos;
create policy "Hosts can manage photos of their own listings"
  on public.listing_photos for all to authenticated
  using (exists (
    select 1 from public.listings l where l.id = listing_id and l.host_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.listings l where l.id = listing_id and l.host_id = (select auth.uid())
  ));

-- AMENITIES
drop policy if exists "Amenities are publicly readable" on public.amenities;
create policy "Amenities are publicly readable"
  on public.amenities for select to authenticated, anon using (true);

drop policy if exists "Only admins can manage amenities" on public.amenities;
create policy "Only admins can manage amenities"
  on public.amenities for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- LISTING AMENITIES
drop policy if exists "Listing amenities are publicly readable" on public.listing_amenities;
create policy "Listing amenities are publicly readable"
  on public.listing_amenities for select to authenticated, anon
  using (exists (
    select 1 from public.listings l
    where l.id = listing_id and l.status = 'published' and l.deleted_at is null
  ));

drop policy if exists "Hosts can manage amenities on their own listings" on public.listing_amenities;
create policy "Hosts can manage amenities on their own listings"
  on public.listing_amenities for all to authenticated
  using (exists (
    select 1 from public.listings l where l.id = listing_id and l.host_id = auth.uid()
  ))
  with check (exists (
    select 1 from public.listings l where l.id = listing_id and l.host_id = auth.uid()
  ));

-- BOOKINGS
drop policy if exists "Guests can view their own bookings" on public.bookings;
create policy "Guests can view their own bookings"
  on public.bookings for select to authenticated using (guest_id = auth.uid());

drop policy if exists "Hosts can view bookings on their own listings" on public.bookings;
create policy "Hosts can view bookings on their own listings"
  on public.bookings for select to authenticated
  using (exists (
    select 1 from public.listings l where l.id = listing_id and l.host_id = auth.uid()
  ));

drop policy if exists "Admins can view all bookings" on public.bookings;
create policy "Admins can view all bookings"
  on public.bookings for select to authenticated using (public.is_admin());

drop policy if exists "Guests can create their own bookings" on public.bookings;
create policy "Guests can create their own bookings"
  on public.bookings for insert to authenticated with check (guest_id = auth.uid());

drop policy if exists "Guests can cancel their own pending bookings" on public.bookings;
create policy "Guests can cancel their own pending bookings"
  on public.bookings for update to authenticated
  using (guest_id = auth.uid() and status = 'pending');

-- PAYMENTS
-- Note: Insert/Update are intentionally restricted to service_role (Edge Functions / backend)
drop policy if exists "Guests can view payments on their own bookings" on public.payments;
create policy "Guests can view payments on their own bookings"
  on public.payments for select to authenticated
  using (exists (
    select 1 from public.bookings b where b.id = booking_id and b.guest_id = auth.uid()
  ));

drop policy if exists "Admins can view all payments" on public.payments;
create policy "Admins can view all payments"
  on public.payments for select to authenticated using (public.is_admin());

-- REVIEWS
drop policy if exists "Reviews on published listings are publicly readable" on public.reviews;
create policy "Reviews on published listings are publicly readable"
  on public.reviews for select to authenticated, anon
  using (exists (
    select 1 from public.listings l
    where l.id = listing_id and l.status = 'published' and l.deleted_at is null
  ));

drop policy if exists "Guests can review their own completed bookings" on public.reviews;
create policy "Guests can review their own completed bookings"
  on public.reviews for insert to authenticated
  with check (
    author_id = auth.uid()
    and exists (
      select 1 from public.bookings b
      where b.id = booking_id and b.guest_id = auth.uid() and b.status = 'completed'
    )
  );

drop policy if exists "Authors can update their own reviews" on public.reviews;
create policy "Authors can update their own reviews"
  on public.reviews for update to authenticated using (author_id = auth.uid());

-- FAVORITES
drop policy if exists "Users can view their own favorites" on public.favorites;
create policy "Users can view their own favorites"
  on public.favorites for select to authenticated using (user_id = auth.uid());

drop policy if exists "Users can manage their own favorites" on public.favorites;
create policy "Users can manage their own favorites"
  on public.favorites for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- NOTIFICATIONS
drop policy if exists "Users can view their own notifications" on public.notifications;
create policy "Users can view their own notifications"
  on public.notifications for select to authenticated using (user_id = auth.uid());

drop policy if exists "Users can mark their own notifications read" on public.notifications;
create policy "Users can mark their own notifications read"
  on public.notifications for update to authenticated using (user_id = auth.uid());

-- AUDIT LOGS
drop policy if exists "Admins can view audit logs" on public.audit_logs;
create policy "Admins can view audit logs"
  on public.audit_logs for select to authenticated using (public.is_admin());

-- =============================================================================
-- 8. STORAGE BUCKETS & POLICIES
-- =============================================================================

-- Ensure storage schema buckets exist
insert into storage.buckets (id, name, public)
values 
  ('avatars', 'avatars', true),
  ('listing-photos', 'listing-photos', true)
on conflict (id) do update set public = true;

-- Storage RLS on storage.objects
drop policy if exists "Anyone can view avatar files" on storage.objects;
create policy "Anyone can view avatar files"
  on storage.objects for select to authenticated, anon
  using (bucket_id = 'avatars');

drop policy if exists "Users can upload their own avatar" on storage.objects;
create policy "Users can upload their own avatar"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Users can update their own avatar" on storage.objects;
create policy "Users can update their own avatar"
  on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Anyone can view listing photos" on storage.objects;
create policy "Anyone can view listing photos"
  on storage.objects for select to authenticated, anon
  using (bucket_id = 'listing-photos');

drop policy if exists "Hosts can upload photos to their own listings" on storage.objects;
create policy "Hosts can upload photos to their own listings"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'listing-photos'
    and exists (
      select 1 from public.listings l
      where l.id::text = (storage.foldername(name))[1] and l.host_id = auth.uid()
    )
  );

-- =============================================================================
-- 9. REPORTING & CLIENT VIEWS
-- =============================================================================

-- 1. Public safe listing view
create or replace view public.listing_public_view with (security_invoker = true) as
select
  l.id,
  l.title,
  l.subtitle,
  l.description,
  l.property_type,
  l.address_line,
  l.city,
  l.state,
  l.country,
  l.postal_code,
  l.latitude,
  l.longitude,
  l.guests,
  l.bedrooms,
  l.beds,
  l.bathrooms,
  l.price_per_night,
  l.currency,
  l.status,
  l.created_at,
  p.id as host_id,
  p.full_name as host_name,
  p.avatar_url as host_avatar_url,
  p.bio as host_bio,
  p.is_superhost
from public.listings l
join public.profiles p on p.id = l.host_id
where l.status = 'published' and l.deleted_at is null;

-- 2. Host dashboard view
create or replace view public.host_bookings_view with (security_invoker = true) as
select
  b.id as booking_id,
  b.check_in,
  b.check_out,
  b.status as booking_status,
  b.total_price,
  b.currency,
  b.guests_count,
  l.id as listing_id,
  l.title as listing_title,
  l.host_id,
  g.id as guest_id,
  g.full_name as guest_name,
  g.avatar_url as guest_avatar_url
from public.bookings b
join public.listings l on l.id = b.listing_id
join public.profiles g on g.id = b.guest_id;

-- 3. Admin monthly revenue view
create or replace view public.admin_monthly_revenue_view with (security_invoker = true) as
select
  date_trunc('month', b.created_at) as month,
  count(*) filter (where b.status in ('confirmed', 'completed')) as total_bookings,
  coalesce(sum(p.amount) filter (where p.status = 'succeeded'), 0.00) as gross_revenue
from public.bookings b
left join public.payments p on p.booking_id = b.id
group by 1
order by 1 desc;

-- =============================================================================
-- 10. SEED DATA FOR DEMO & TESTING
-- =============================================================================

-- Amenities
insert into public.amenities (id, key, label, category, icon_key) values
  ('11111111-0000-0000-0000-000000000001', 'wifi', 'Fast Wi-Fi (350 Mbps)', 'Essentials', 'wifi'),
  ('11111111-0000-0000-0000-000000000002', 'kitchen', 'Chef’s kitchen & wine cooler', 'Kitchen', 'chef-hat'),
  ('11111111-0000-0000-0000-000000000003', 'parking', 'Free heated garage parking on premises', 'Parking', 'car'),
  ('11111111-0000-0000-0000-000000000004', 'pool', 'Private infinity heated pool', 'Outdoor', 'waves'),
  ('11111111-0000-0000-0000-000000000005', 'ac', 'Central air conditioning & climate control', 'Essentials', 'wind'),
  ('11111111-0000-0000-0000-000000000006', 'workspace', 'Dedicated ergonomic workspace with monitor', 'Work', 'laptop'),
  ('11111111-0000-0000-0000-000000000007', 'tv', '75" 4K OLED TV with Netflix & sound system', 'Entertainment', 'tv'),
  ('11111111-0000-0000-0000-000000000008', 'hot-tub', 'Private outdoor cedar hot tub', 'Outdoor', 'bath'),
  ('11111111-0000-0000-0000-000000000009', 'fireplace', 'Indoor gas fireplace', 'Essentials', 'flame'),
  ('11111111-0000-0000-0000-000000000010', 'washer', 'In-unit washer & dryer', 'Essentials', 'shirt'),
  ('11111111-0000-0000-0000-000000000011', 'smoke-alarm', 'Smoke alarm installed', 'Safety', 'shield-alert'),
  ('11111111-0000-0000-0000-000000000012', 'first-aid', 'First aid kit', 'Safety', 'cross')
on conflict (key) do update set
  label = excluded.label,
  category = excluded.category,
  icon_key = excluded.icon_key;

-- Demo Profile / Host & Guest:
-- Note: In Supabase, auth.users contains actual accounts. If an auth user already exists in auth.users,
-- link the demo listing to that user. If not, this block safely checks and runs.
do $$
declare
  v_host_id uuid;
  v_listing_id uuid := 'b0000000-0000-0000-0000-000000000001';
begin
  select id into v_host_id from auth.users order by created_at asc limit 1;

  if v_host_id is not null then
    insert into public.profiles (id, full_name, avatar_url, bio, role, is_superhost)
    values (
      v_host_id,
      'Nilima & Marc',
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=250&q=80',
      'Architects and passionate travelers. We built this modern mountain sanctuary to celebrate nature and clean Scandinavian design. Superhosts for over 6 years.',
      'host',
      true
    )
    on conflict (id) do update set
      full_name = excluded.full_name,
      avatar_url = excluded.avatar_url,
      bio = excluded.bio,
      is_superhost = true;

    insert into public.listings (
      id, host_id, title, subtitle, description, property_type,
      address_line, city, state, country, postal_code, latitude, longitude,
      guests, bedrooms, beds, bathrooms, price_per_night, currency, status
    ) values (
      v_listing_id,
      v_host_id,
      'The Glass House — Modern Alpine Sanctuary with Panoramic Valley Views',
      'Entire villa in Aspen, Colorado, United States',
      'Perched high above Roaring Fork Valley, The Glass House is an award-winning architectural triumph blending floor-to-ceiling glass, cedar timbers, and volcanic stone. Enjoy unmatched morning sunrises, an outdoor heated infinity pool, private cedar sauna, gourmet kitchen with Miele appliances, and heated radiant floors throughout. Located just 8 minutes from downtown Aspen and world-class ski slopes.',
      'Entire villa',
      '4200 Red Mountain Road',
      'Aspen',
      'Colorado',
      'United States',
      '81611',
      39.191098,
      -106.817535,
      8, 4, 5, 3.5,
      650.00,
      'USD',
      'published'
    )
    on conflict (id) do update set
      title = excluded.title,
      description = excluded.description,
      price_per_night = excluded.price_per_night,
      status = 'published';

    delete from public.listing_photos where listing_id = v_listing_id;
    insert into public.listing_photos (listing_id, storage_path, room_label, caption, display_order, is_hero) values
      (v_listing_id, 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1600&q=85', 'Exterior & Architecture', 'Floor-to-ceiling glass architecture at dusk overlooking Aspen valley', 0, true),
      (v_listing_id, 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1000&q=80', 'Living room', 'Sunlit living room with suspended fireplace and custom Italian leather seating', 1, false),
      (v_listing_id, 'https://images.unsplash.com/photo-1600566753376-12c8ab7fb75b?auto=format&fit=crop&w=1000&q=80', 'Kitchen', 'Chef’s kitchen featuring Calacatta marble island and Wolf gas range', 2, false),
      (v_listing_id, 'https://images.unsplash.com/photo-1540518614846-7ede433c4550?auto=format&fit=crop&w=1000&q=80', 'Primary Bedroom', 'King suite with private balcony, organic linen bedding and mountain view', 3, false),
      (v_listing_id, 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=1000&q=80', 'Bathroom', 'Spa bathroom with freestanding soaking tub and rain shower', 4, false),
      (v_listing_id, 'https://images.unsplash.com/photo-1576013551627-0cc20b96c2a7?auto=format&fit=crop&w=1000&q=80', 'Outdoor & Pool', 'Year-round heated infinity pool floating above the alpine ridge', 5, false),
      (v_listing_id, 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1000&q=80', 'Patio & Deck', 'Outdoor cedar lounge with fire pit for stargazing', 6, false),
      (v_listing_id, 'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=1000&q=80', 'Second Bedroom', 'Spacious queen guest suite with ensuite bath and mountain vistas', 7, false),
      (v_listing_id, 'https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=1000&q=80', 'Dining Area', 'Handcrafted walnut dining table seating 10 beneath designer pendant lighting', 8, false),
      (v_listing_id, 'https://images.unsplash.com/photo-1524758631624-e2822e304c36?auto=format&fit=crop&w=1000&q=80', 'Workspace', 'Quiet executive office suite with high-speed fiber internet and monitor', 9, false);

    delete from public.listing_amenities where listing_id = v_listing_id;
    insert into public.listing_amenities (listing_id, amenity_id)
    select v_listing_id, id from public.amenities;
  end if;
end $$;

-- =============================================================================
-- END OF SCHEMA.SQL
-- =============================================================================
