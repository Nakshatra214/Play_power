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
  "new_message",
  "payment_succeeded",
  "booking_created",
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
  isSuspended: boolean("is_suspended").default(false).notNull(),
  suspendedAt: timestamp("suspended_at", { withTimezone: true }),
  suspensionReason: text("suspension_reason"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index("idx_profiles_role_suspended").on(table.role, table.isSuspended),
]);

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
  isHidden: boolean("is_hidden").default(false).notNull(),
  hiddenAt: timestamp("hidden_at", { withTimezone: true }),
  hiddenReason: text("hidden_reason"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index("idx_reviews_listing_id").on(table.listingId),
  index("idx_reviews_author_id").on(table.authorId),
  index("idx_reviews_is_hidden").on(table.isHidden),
]);

export const wishlistItems = pgTable("wishlist_items", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").notNull().references(() => profiles.id, { onDelete: "cascade" }),
  listingId: uuid("listing_id").notNull().references(() => listings.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex("idx_wishlist_items_user_listing").on(table.userId, table.listingId),
  index("idx_wishlist_items_user_id").on(table.userId),
]);

export const favorites = pgTable("favorites", {
  userId: uuid("user_id").notNull().references(() => profiles.id, { onDelete: "cascade" }),
  listingId: uuid("listing_id").notNull().references(() => listings.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  primaryKey({ columns: [table.userId, table.listingId] }),
]);

export const conversations = pgTable("conversations", {
  id: uuid("id").defaultRandom().primaryKey(),
  listingId: uuid("listing_id").notNull().references(() => listings.id, { onDelete: "cascade" }),
  bookingId: uuid("booking_id").references(() => bookings.id, { onDelete: "set null" }),
  guestId: uuid("guest_id").notNull().references(() => profiles.id, { onDelete: "cascade" }),
  hostId: uuid("host_id").notNull().references(() => profiles.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex("idx_conversations_listing_guest").on(table.listingId, table.guestId),
  index("idx_conversations_guest_id").on(table.guestId),
  index("idx_conversations_host_id").on(table.hostId),
]);

export const messages = pgTable("messages", {
  id: uuid("id").defaultRandom().primaryKey(),
  conversationId: uuid("conversation_id").notNull().references(() => conversations.id, { onDelete: "cascade" }),
  senderId: uuid("sender_id").notNull().references(() => profiles.id, { onDelete: "cascade" }),
  body: text("body").notNull(),
  readAt: timestamp("read_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index("idx_messages_conversation_created").on(table.conversationId, table.createdAt),
  index("idx_messages_sender_id").on(table.senderId),
]);

export const notifications = pgTable("notifications", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").notNull().references(() => profiles.id, { onDelete: "cascade" }),
  type: notificationTypeEnum("type").notNull(),
  title: text("title").notNull(),
  body: text("body"),
  href: text("href"),
  idempotencyKey: text("idempotency_key"),
  isRead: boolean("is_read").default(false).notNull(),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index("idx_notifications_user_created").on(table.userId, table.createdAt),
  uniqueIndex("idx_notifications_user_idempotency").on(table.userId, table.idempotencyKey),
]);

export const auditLogs = pgTable("audit_logs", {
  id: uuid("id").defaultRandom().primaryKey(),
  actorId: uuid("actor_id").references(() => profiles.id, { onDelete: "set null" }),
  action: text("action").notNull(),
  tableName: text("table_name").notNull(),
  recordId: uuid("record_id").notNull(),
  oldData: jsonb("old_data"),
  newData: jsonb("new_data"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index("idx_audit_logs_actor").on(table.actorId),
  index("idx_audit_logs_created_at").on(table.createdAt),
  index("idx_audit_logs_table_record").on(table.tableName, table.recordId),
]);

export const reports = pgTable("reports", {
  id: uuid("id").defaultRandom().primaryKey(),
  reporterId: uuid("reporter_id").notNull().references(() => profiles.id, { onDelete: "cascade" }),
  targetType: text("target_type").notNull(),
  targetId: uuid("target_id").notNull(),
  reason: text("reason").notNull(),
  description: text("description"),
  status: text("status").default("open").notNull(),
  assignedTo: uuid("assigned_to").references(() => profiles.id, { onDelete: "set null" }),
  resolutionNotes: text("resolution_notes"),
  resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index("idx_reports_status_created").on(table.status, table.createdAt),
  index("idx_reports_reporter_id").on(table.reporterId),
  index("idx_reports_target").on(table.targetType, table.targetId),
]);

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

export const favoritesRelations = relations(favorites, ({ one }) => ({
  user: one(profiles, { fields: [favorites.userId], references: [profiles.id] }),
  listing: one(listings, { fields: [favorites.listingId], references: [listings.id] }),
}));

export const wishlistItemsRelations = relations(wishlistItems, ({ one }) => ({
  user: one(profiles, { fields: [wishlistItems.userId], references: [profiles.id] }),
  listing: one(listings, { fields: [wishlistItems.listingId], references: [listings.id] }),
}));

export const conversationsRelations = relations(conversations, ({ one, many }) => ({
  listing: one(listings, { fields: [conversations.listingId], references: [listings.id] }),
  booking: one(bookings, { fields: [conversations.bookingId], references: [bookings.id] }),
  guest: one(profiles, { fields: [conversations.guestId], references: [profiles.id] }),
  host: one(profiles, { fields: [conversations.hostId], references: [profiles.id] }),
  messages: many(messages),
}));

export const messagesRelations = relations(messages, ({ one }) => ({
  conversation: one(conversations, { fields: [messages.conversationId], references: [conversations.id] }),
  sender: one(profiles, { fields: [messages.senderId], references: [profiles.id] }),
}));

export const auditLogsRelations = relations(auditLogs, ({ one }) => ({
  actor: one(profiles, { fields: [auditLogs.actorId], references: [profiles.id] }),
}));

export const reportsRelations = relations(reports, ({ one }) => ({
  reporter: one(profiles, { fields: [reports.reporterId], references: [profiles.id] }),
  assignee: one(profiles, { fields: [reports.assignedTo], references: [profiles.id] }),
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
export type WishlistItemRecord = typeof wishlistItems.$inferSelect;
export type ConversationRecord = typeof conversations.$inferSelect;
export type MessageRecord = typeof messages.$inferSelect;
export type NotificationRecord = typeof notifications.$inferSelect;
export type AuditLogRecord = typeof auditLogs.$inferSelect;
export type ReportRecord = typeof reports.$inferSelect;
export type NewReportRecord = typeof reports.$inferInsert;


