-- ============================================================
-- STAGE 6 MIGRATION: 0004_user_experience.sql
-- Profiles, Wishlist, Reviews, Messaging, and Notifications
-- ============================================================

-- 1. Extend notification_type enum with Stage 6 types
ALTER TYPE "public"."notification_type" ADD VALUE IF NOT EXISTS 'new_message';
ALTER TYPE "public"."notification_type" ADD VALUE IF NOT EXISTS 'payment_succeeded';
ALTER TYPE "public"."notification_type" ADD VALUE IF NOT EXISTS 'booking_created';

-- 2. Create wishlist_items table
CREATE TABLE IF NOT EXISTS "public"."wishlist_items" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL REFERENCES "public"."profiles"("id") ON DELETE CASCADE,
  "listing_id" uuid NOT NULL REFERENCES "public"."listings"("id") ON DELETE CASCADE,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "wishlist_items_user_listing_unique" UNIQUE("user_id", "listing_id")
);

CREATE INDEX IF NOT EXISTS "idx_wishlist_items_user_id" ON "public"."wishlist_items" ("user_id");
CREATE INDEX IF NOT EXISTS "idx_wishlist_items_listing_id" ON "public"."wishlist_items" ("listing_id");

-- Also ensure existing favorites table has identical sync / compatibility if needed
CREATE TABLE IF NOT EXISTS "public"."favorites" (
  "user_id" uuid NOT NULL REFERENCES "public"."profiles"("id") ON DELETE CASCADE,
  "listing_id" uuid NOT NULL REFERENCES "public"."listings"("id") ON DELETE CASCADE,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "favorites_user_id_listing_id_pk" PRIMARY KEY("user_id", "listing_id")
);

-- 3. Create conversations table
CREATE TABLE IF NOT EXISTS "public"."conversations" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "listing_id" uuid NOT NULL REFERENCES "public"."listings"("id") ON DELETE CASCADE,
  "booking_id" uuid REFERENCES "public"."bookings"("id") ON DELETE SET NULL,
  "guest_id" uuid NOT NULL REFERENCES "public"."profiles"("id") ON DELETE CASCADE,
  "host_id" uuid NOT NULL REFERENCES "public"."profiles"("id") ON DELETE CASCADE,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "conversations_listing_guest_unique" UNIQUE("listing_id", "guest_id")
);

CREATE INDEX IF NOT EXISTS "idx_conversations_guest_id" ON "public"."conversations" ("guest_id");
CREATE INDEX IF NOT EXISTS "idx_conversations_host_id" ON "public"."conversations" ("host_id");
CREATE INDEX IF NOT EXISTS "idx_conversations_listing_id" ON "public"."conversations" ("listing_id");
CREATE INDEX IF NOT EXISTS "idx_conversations_booking_id" ON "public"."conversations" ("booking_id");

-- 4. Create messages table
CREATE TABLE IF NOT EXISTS "public"."messages" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "conversation_id" uuid NOT NULL REFERENCES "public"."conversations"("id") ON DELETE CASCADE,
  "sender_id" uuid NOT NULL REFERENCES "public"."profiles"("id") ON DELETE CASCADE,
  "body" text NOT NULL,
  "read_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "idx_messages_conversation_created" ON "public"."messages" ("conversation_id", "created_at");
CREATE INDEX IF NOT EXISTS "idx_messages_sender_id" ON "public"."messages" ("sender_id");

-- 5. Notifications table enhancements: add href and idempotency_key
ALTER TABLE "public"."notifications"
  ADD COLUMN IF NOT EXISTS "href" text,
  ADD COLUMN IF NOT EXISTS "idempotency_key" text;

CREATE UNIQUE INDEX IF NOT EXISTS "idx_notifications_user_idempotency" 
  ON "public"."notifications" ("user_id", "idempotency_key") 
  WHERE idempotency_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS "idx_notifications_user_created" 
  ON "public"."notifications" ("user_id", "created_at" DESC);

-- 6. Reviews table enhancements
ALTER TABLE "public"."reviews"
  ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone DEFAULT now() NOT NULL;

CREATE INDEX IF NOT EXISTS "idx_reviews_listing_id" ON "public"."reviews" ("listing_id");
CREATE INDEX IF NOT EXISTS "idx_reviews_author_id" ON "public"."reviews" ("author_id");

-- 7. Enable RLS on newly created tables
ALTER TABLE "public"."wishlist_items" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."conversations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."messages" ENABLE ROW LEVEL SECURITY;

-- Wishlist RLS
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'wishlist_user_all') THEN
    CREATE POLICY "wishlist_user_all" ON "public"."wishlist_items"
      FOR ALL
      TO authenticated
      USING (user_id = auth.uid())
      WITH CHECK (user_id = auth.uid());
  END IF;
END $$;

-- Conversations RLS: only participants can view
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'conversations_participant_select') THEN
    CREATE POLICY "conversations_participant_select" ON "public"."conversations"
      FOR SELECT
      TO authenticated
      USING (guest_id = auth.uid() OR host_id = auth.uid());
  END IF;
END $$;

-- Messages RLS: only participants of the conversation can view and insert
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'messages_participant_select') THEN
    CREATE POLICY "messages_participant_select" ON "public"."messages"
      FOR SELECT
      TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM "public"."conversations" c
          WHERE c.id = messages.conversation_id
            AND (c.guest_id = auth.uid() OR c.host_id = auth.uid())
        )
      );
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'messages_participant_insert') THEN
    CREATE POLICY "messages_participant_insert" ON "public"."messages"
      FOR INSERT
      TO authenticated
      WITH CHECK (
        sender_id = auth.uid()
        AND EXISTS (
          SELECT 1 FROM "public"."conversations" c
          WHERE c.id = messages.conversation_id
            AND (c.guest_id = auth.uid() OR c.host_id = auth.uid())
        )
      );
  END IF;
END $$;
