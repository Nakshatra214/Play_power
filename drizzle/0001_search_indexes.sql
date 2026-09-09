-- Migration: 0001_search_indexes.sql
-- Purpose: Optimize search and discovery queries across status, location, price, capacity, and date fields.

CREATE INDEX IF NOT EXISTS "listings_status_idx" ON "listings" ("status");
CREATE INDEX IF NOT EXISTS "listings_city_idx" ON "listings" ("city");
CREATE INDEX IF NOT EXISTS "listings_price_idx" ON "listings" ("price_per_night");
CREATE INDEX IF NOT EXISTS "listings_guests_idx" ON "listings" ("guests");
CREATE INDEX IF NOT EXISTS "listings_property_type_idx" ON "listings" ("property_type");
CREATE INDEX IF NOT EXISTS "listings_created_at_idx" ON "listings" ("created_at");
