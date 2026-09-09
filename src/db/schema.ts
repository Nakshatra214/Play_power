import {
  pgTable,
  uuid,
  text,
  boolean,
  integer,
  numeric,
  timestamp,
  date,
  jsonb,
  primaryKey,
  pgEnum,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

// Enums
export const userRoleEnum = pgEnum("user_role", ["guest", "host", "admin"]);
export const listingStatusEnum = pgEnum("listing_status", ["draft", "published", "archived"]);
export const bookingStatusEnum = pgEnum("booking_status", ["pending", "confirmed", "cancelled", "completed"]);
export const paymentStatusEnum = pgEnum("payment_status", ["pending", "succeeded", "failed", "refunded"]);
export const notificationTypeEnum = pgEnum("notification_type", [
  "booking_confirmed",
  "booking_cancelled",
  "payment_failed",
  "new_review",
  "listing_published",
]);

// Tables
export const profiles = pgTable("profiles", {
  id: uuid("id").primaryKey(),
  fullName: text("full_name").notNull(),
  avatarUrl: text("avatar_url"),
  phone: text("phone"),
  bio: text("bio"),
  role: userRoleEnum("role").default("guest").notNull(),
  isSuperhost: boolean("is_superhost").default(false).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const listings = pgTable("listings", {
  id: uuid("id").defaultRandom().primaryKey(),
  hostId: uuid("host_id").notNull().references(() => profiles.id, { onDelete: "restrict" }),
  title: text("title").notNull(),
  subtitle: text("subtitle"),
  description: text("description"),
  propertyType: text("property_type").notNull(),
  addressLine: text("address_line").notNull(),
  city: text("city").notNull(),
  state: text("state"),
  country: text("country").notNull(),
  postalCode: text("postal_code"),
  latitude: numeric("latitude", { precision: 9, scale: 6 }),
  longitude: numeric("longitude", { precision: 9, scale: 6 }),
  guests: integer("guests").default(1).notNull(),
  bedrooms: integer("bedrooms").default(0).notNull(),
  beds: integer("beds").default(1).notNull(),
  bathrooms: numeric("bathrooms", { precision: 3, scale: 1 }).default("1.0").notNull(),
  pricePerNight: numeric("price_per_night", { precision: 10, scale: 2 }).notNull(),
  currency: text("currency").default("USD").notNull(),
  status: listingStatusEnum("status").default("draft").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
}, (table) => [
  index("listings_status_idx").on(table.status),
  index("listings_city_idx").on(table.city),
  index("listings_price_idx").on(table.pricePerNight),
  index("listings_guests_idx").on(table.guests),
  index("listings_property_type_idx").on(table.propertyType),
  index("listings_created_at_idx").on(table.createdAt),
]);

export const listingPhotos = pgTable("listing_photos", {
  id: uuid("id").defaultRandom().primaryKey(),
  listingId: uuid("listing_id").notNull().references(() => listings.id, { onDelete: "cascade" }),
  storagePath: text("storage_path").notNull(),
  roomLabel: text("room_label"),
  caption: text("caption"),
  displayOrder: integer("display_order").default(0).notNull(),
  isHero: boolean("is_hero").default(false).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const amenities = pgTable("amenities", {
  id: uuid("id").defaultRandom().primaryKey(),
  key: text("key").notNull().unique(),
  label: text("label").notNull(),
  category: text("category"),
  iconKey: text("icon_key"),
});

export const listingAmenities = pgTable("listing_amenities", {
  listingId: uuid("listing_id").notNull().references(() => listings.id, { onDelete: "cascade" }),
  amenityId: uuid("amenity_id").notNull().references(() => amenities.id, { onDelete: "restrict" }),
}, (table) => [
  primaryKey({ columns: [table.listingId, table.amenityId] }),
]);

export const bookings = pgTable("bookings", {
  id: uuid("id").defaultRandom().primaryKey(),
  listingId: uuid("listing_id").notNull().references(() => listings.id, { onDelete: "restrict" }),
  guestId: uuid("guest_id").notNull().references(() => profiles.id, { onDelete: "restrict" }),
  checkIn: date("check_in").notNull(),
  checkOut: date("check_out").notNull(),
  guestsCount: integer("guests_count").default(1).notNull(),
  status: bookingStatusEnum("status").default("pending").notNull(),
  totalPrice: numeric("total_price", { precision: 10, scale: 2 }).notNull(),
  currency: text("currency").default("USD").notNull(),
  idempotencyKey: text("idempotency_key"),
  paymentStatus: text("payment_status").default("pending").notNull(),
  paymentIntentId: text("payment_intent_id"),
  paymentExpiresAt: timestamp("payment_expires_at", { withTimezone: true }),
  paidAt: timestamp("paid_at", { withTimezone: true }),
  paymentFailureReason: text("payment_failure_reason"),
  cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
  refundId: text("refund_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex("idx_bookings_payment_intent_id").on(table.paymentIntentId),
  index("idx_bookings_payment_expires_at").on(table.paymentExpiresAt),
]);

export const stripeWebhookEvents = pgTable("stripe_webhook_events", {
  id: uuid("id").defaultRandom().primaryKey(),
  stripeEventId: text("stripe_event_id").unique().notNull(),
  eventType: text("event_type").notNull(),
  processedAt: timestamp("processed_at", { withTimezone: true }).defaultNow().notNull(),
  processingStatus: text("processing_status").notNull(),
  errorMessage: text("error_message"),
  bookingId: uuid("booking_id").references(() => bookings.id, { onDelete: "set null" }),
  paymentIntentId: text("payment_intent_id"),
  payload: jsonb("payload"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index("idx_stripe_webhook_events_stripe_id").on(table.stripeEventId),
  index("idx_stripe_webhook_events_pi_id").on(table.paymentIntentId),
]);

export const payments = pgTable("payments", {
  id: uuid("id").defaultRandom().primaryKey(),
  bookingId: uuid("booking_id").notNull().unique().references(() => bookings.id, { onDelete: "restrict" }),
  amount: numeric("amount", { precision: 10, scale: 2 }).notNull(),
  currency: text("currency").default("USD").notNull(),
  status: paymentStatusEnum("status").default("pending").notNull(),
  provider: text("provider").notNull(),
  providerPaymentId: text("provider_payment_id").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const reviews = pgTable("reviews", {
  id: uuid("id").defaultRandom().primaryKey(),
  bookingId: uuid("booking_id").notNull().unique().references(() => bookings.id, { onDelete: "cascade" }),
  listingId: uuid("listing_id").notNull().references(() => listings.id, { onDelete: "cascade" }),
  authorId: uuid("author_id").notNull().references(() => profiles.id, { onDelete: "restrict" }),
  rating: integer("rating").notNull(),
  comment: text("comment"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const favorites = pgTable("favorites", {
  userId: uuid("user_id").notNull().references(() => profiles.id, { onDelete: "cascade" }),
  listingId: uuid("listing_id").notNull().references(() => listings.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  primaryKey({ columns: [table.userId, table.listingId] }),
]);

export const notifications = pgTable("notifications", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").notNull().references(() => profiles.id, { onDelete: "cascade" }),
  type: notificationTypeEnum("type").notNull(),
  title: text("title").notNull(),
  body: text("body"),
  isRead: boolean("is_read").default(false).notNull(),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const auditLogs = pgTable("audit_logs", {
  id: uuid("id").defaultRandom().primaryKey(),
  actorId: uuid("actor_id").references(() => profiles.id, { onDelete: "set null" }),
  action: text("action").notNull(),
  tableName: text("table_name").notNull(),
  recordId: uuid("record_id").notNull(),
  oldData: jsonb("old_data"),
  newData: jsonb("new_data"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// Relations
export const listingsRelations = relations(listings, ({ one, many }) => ({
  host: one(profiles, { fields: [listings.hostId], references: [profiles.id] }),
  photos: many(listingPhotos),
  amenities: many(listingAmenities),
  bookings: many(bookings),
  reviews: many(reviews),
  favorites: many(favorites),
}));

export const listingPhotosRelations = relations(listingPhotos, ({ one }) => ({
  listing: one(listings, { fields: [listingPhotos.listingId], references: [listings.id] }),
}));

export const listingAmenitiesRelations = relations(listingAmenities, ({ one }) => ({
  listing: one(listings, { fields: [listingAmenities.listingId], references: [listings.id] }),
  amenity: one(amenities, { fields: [listingAmenities.amenityId], references: [amenities.id] }),
}));

export const bookingsRelations = relations(bookings, ({ one }) => ({
  listing: one(listings, { fields: [bookings.listingId], references: [listings.id] }),
  guest: one(profiles, { fields: [bookings.guestId], references: [profiles.id] }),
  payment: one(payments, { fields: [bookings.id], references: [payments.bookingId] }),
  review: one(reviews, { fields: [bookings.id], references: [reviews.bookingId] }),
}));

// Inferred TypeScript Types
export type Profile = typeof profiles.$inferSelect;
export type NewProfile = typeof profiles.$inferInsert;
export type ListingRecord = typeof listings.$inferSelect;
export type NewListingRecord = typeof listings.$inferInsert;
export type ListingPhotoRecord = typeof listingPhotos.$inferSelect;
export type AmenityRecord = typeof amenities.$inferSelect;
export type BookingRecord = typeof bookings.$inferSelect;
export type NewBookingRecord = typeof bookings.$inferInsert;
export type PaymentRecord = typeof payments.$inferSelect;
export type ReviewRecord = typeof reviews.$inferSelect;
export type FavoriteRecord = typeof favorites.$inferSelect;
export type NotificationRecord = typeof notifications.$inferSelect;
export type AuditLogRecord = typeof auditLogs.$inferSelect;

