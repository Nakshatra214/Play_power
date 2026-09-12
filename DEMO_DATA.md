# Production Demo Dataset Specification

Comprehensive documentation of the authoritative, realistic Indian demo dataset seeded into the PostgreSQL / Supabase database.

---

## 1. Summary Metrics

| Metric | Value |
| :--- | :--- |
| **Total Demo Hosts** | 8 |
| **Total Published Listings** | 8 |
| **Target Country** | India (100% Domestic) |
| **Listing Status** | `published` (100% satisfy validation rules) |
| **Currency** | `INR` (₹) |
| **Total Property Photos** | 47 high-resolution curated royalty-free photos |
| **Average Photos per Listing** | 5.88 photos |
| **Nightly Price Range** | ₹1,800 – ₹7,500 |
| **Guest Capacity Range** | 4 – 8 guests |

---

## 2. City & Geographic Distribution

| Host Name | City | State | Locality / Landmark | Property Type |
| :--- | :--- | :--- | :--- | :--- |
| **Aarav Mehta** | Mumbai | Maharashtra | Bandra West, Pali Hill Promenade | Apartment |
| **Riya Sharma** | New Delhi | Delhi | Connaught Place, Barakhamba Road | House |
| **Kabir Malhotra** | Jaipur | Rajasthan | Pink City, Gangori Bazaar Road | Villa / Haveli |
| **Ananya Kapoor** | Kota | Rajasthan | Ballabh Nagar, Chambal Riverfront | Guesthouse |
| **Arjun Verma** | Goa | Goa | Anjuna, De Mello Vaddo | Villa |
| **Meera Joshi** | Bangalore | Karnataka | Indiranagar, 12th Main Road | Apartment |
| **Rohan Shah** | Hyderabad | Telangana | Banjara Hills, Road No. 12 | House |
| **Ishita Rao** | Udaipur | Rajasthan | Chandpole Ghat, Lake Pichola | Villa |

---

## 3. Property Specifications & Capacity

| City | Title | Property Type | Guests | Bedrooms | Beds | Bathrooms | Price / Night |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| **Mumbai** | Sea-Facing Art Deco Penthouse in Bandra West | Apartment | 4 | 2 | 2 | 2.0 | **₹4,500** |
| **New Delhi** | Heritage Colonial Bungalow Suite near Connaught Place | House | 6 | 3 | 3 | 3.0 | **₹4,000** |
| **Jaipur** | Royal Rajputana Haveli with Courtyard & Plunge Pool | Villa | 6 | 3 | 4 | 3.0 | **₹3,200** |
| **Kota** | Chambal Riverside Serenity Suite & Garden Pavilion | Guesthouse | 4 | 2 | 2 | 2.0 | **₹1,800** |
| **Goa** | Portuguese Sunlit Heritage Villa with Private Pool in Anjuna | Villa | 7 | 3 | 4 | 3.0 | **₹7,500** |
| **Bangalore** | Tech Park Skyline Penthouse with Lush Balcony in Indiranagar | Apartment | 5 | 2 | 3 | 2.0 | **₹4,200** |
| **Hyderabad** | Nawabi Courtyard Residence near Jubilee Hills | House | 6 | 3 | 3 | 3.0 | **₹4,600** |
| **Udaipur** | Lake Pichola Palatial Sunset Villa overlooking Jag Mandir | Villa | 8 | 4 | 5 | 4.0 | **₹6,500** |

---

## 4. Attached Database Amenities

All listings are attached to real records in the `amenities` and `listing_amenities` tables:

| City | Attached Amenity Keys |
| :--- | :--- |
| **Mumbai** | `wifi`, `ac`, `kitchen`, `parking`, `tv`, `workspace`, `washer`, `smoke-alarm` |
| **New Delhi** | `wifi`, `ac`, `kitchen`, `parking`, `tv`, `workspace`, `fireplace`, `first-aid` |
| **Jaipur** | `wifi`, `ac`, `kitchen`, `pool`, `parking`, `tv`, `hot-tub`, `first-aid` |
| **Kota** | `wifi`, `ac`, `kitchen`, `parking`, `tv`, `workspace`, `washer`, `first-aid` |
| **Goa** | `wifi`, `ac`, `kitchen`, `pool`, `parking`, `tv`, `washer`, `smoke-alarm` |
| **Bangalore** | `wifi`, `ac`, `kitchen`, `parking`, `workspace`, `tv`, `washer`, `smoke-alarm` |
| **Hyderabad** | `wifi`, `ac`, `kitchen`, `parking`, `workspace`, `tv`, `washer`, `first-aid` |
| **Udaipur** | `wifi`, `ac`, `kitchen`, `pool`, `hot-tub`, `parking`, `tv`, `first-aid` |

---

## 5. Photo Distribution & Coverage

Every listing contains 5 to 6 dedicated photos categorized by room label:

1. **Exterior / Hero View** (`is_hero = true`, `display_order = 0`)
2. **Living Room / Grand Salon** (`display_order = 1`)
3. **Master Bedroom / Suite** (`display_order = 2`)
4. **Bathroom / Spa Bath** (`display_order = 3`)
5. **Kitchen / Dining** (`display_order = 4`)
6. **Balcony / Pool / Garden / Courtyard** (`display_order = 5`)

---

## 6. Security & Architecture Compliance

1. **Supabase Auth Integration**: Every host has a genuine `auth.users` row with confirmed email and hashed password.
2. **PostgreSQL RLS & Profiles**: Every host profile is mapped in `public.profiles` with `role = "host"`, `is_superhost = true`.
3. **Server-Authoritative Pricing**: All listings set `currency = "INR"`. Calculation logic in `/api/bookings/quote` and `/api/bookings/intent` derives nightly rates, cleaning fees, and platform service fees authoritatively.
4. **No Plaintext Passwords in Application Tables**: Passwords reside exclusively in `auth.users` managed by Supabase Auth bcrypt hashing.
5. **Idempotent Automation**: Seed script (`npm run seed:demo`) detects existing users and listings, updating without duplication.
