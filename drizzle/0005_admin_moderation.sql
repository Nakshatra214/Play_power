-- ============================================================
-- STAGE 7 MIGRATION: 0005_admin_moderation.sql
-- Admin, User Suspension, Content Moderation, Abuse Reports & Audit Logs
-- ============================================================

-- 1. Extend profiles table with suspension fields
ALTER TABLE "public"."profiles" 
  ADD COLUMN IF NOT EXISTS "is_suspended" boolean DEFAULT false NOT NULL,
  ADD COLUMN IF NOT EXISTS "suspended_at" timestamp with time zone,
  ADD COLUMN IF NOT EXISTS "suspension_reason" text;

CREATE INDEX IF NOT EXISTS "idx_profiles_role_suspended" ON "public"."profiles" ("role", "is_suspended");

-- 2. Extend reviews table with moderation fields
ALTER TABLE "public"."reviews" 
  ADD COLUMN IF NOT EXISTS "is_hidden" boolean DEFAULT false NOT NULL,
  ADD COLUMN IF NOT EXISTS "hidden_at" timestamp with time zone,
  ADD COLUMN IF NOT EXISTS "hidden_reason" text;

CREATE INDEX IF NOT EXISTS "idx_reviews_is_hidden" ON "public"."reviews" ("is_hidden");

-- 3. Create reports table for abuse reporting
CREATE TABLE IF NOT EXISTS "public"."reports" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "reporter_id" uuid NOT NULL REFERENCES "public"."profiles"("id") ON DELETE CASCADE,
  "target_type" text NOT NULL,
  "target_id" uuid NOT NULL,
  "reason" text NOT NULL,
  "description" text,
  "status" text DEFAULT 'open' NOT NULL,
  "assigned_to" uuid REFERENCES "public"."profiles"("id") ON DELETE SET NULL,
  "resolution_notes" text,
  "resolved_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "reports_target_type_check" CHECK ("target_type" IN ('listing', 'review', 'user', 'message')),
  CONSTRAINT "reports_status_check" CHECK ("status" IN ('open', 'investigating', 'resolved', 'dismissed'))
);

CREATE INDEX IF NOT EXISTS "idx_reports_status_created" ON "public"."reports" ("status", "created_at" DESC);
CREATE INDEX IF NOT EXISTS "idx_reports_reporter_id" ON "public"."reports" ("reporter_id");
CREATE INDEX IF NOT EXISTS "idx_reports_target" ON "public"."reports" ("target_type", "target_id");

-- 4. Add performance indexes to audit_logs
CREATE INDEX IF NOT EXISTS "idx_audit_logs_actor" ON "public"."audit_logs" ("actor_id");
CREATE INDEX IF NOT EXISTS "idx_audit_logs_created_at" ON "public"."audit_logs" ("created_at" DESC);
CREATE INDEX IF NOT EXISTS "idx_audit_logs_table_record" ON "public"."audit_logs" ("table_name", "record_id");

-- 5. Row-Level Security on reports and audit_logs
ALTER TABLE "public"."reports" ENABLE ROW LEVEL SECURITY;

DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'reports' AND policyname = 'reports_user_select'
  ) THEN
    CREATE POLICY "reports_user_select" ON "public"."reports" 
      FOR SELECT USING (auth.uid() = reporter_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'reports' AND policyname = 'reports_user_insert'
  ) THEN
    CREATE POLICY "reports_user_insert" ON "public"."reports" 
      FOR INSERT WITH CHECK (auth.uid() = reporter_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'reports' AND policyname = 'reports_admin_all'
  ) THEN
    CREATE POLICY "reports_admin_all" ON "public"."reports" 
      FOR ALL USING (
        EXISTS (
          SELECT 1 FROM "public"."profiles" 
          WHERE "profiles"."id" = auth.uid() AND "profiles"."role" = 'admin'
        )
      );
  END IF;
END $$;

ALTER TABLE "public"."audit_logs" ENABLE ROW LEVEL SECURITY;

DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'audit_logs' AND policyname = 'audit_logs_admin_select'
  ) THEN
    CREATE POLICY "audit_logs_admin_select" ON "public"."audit_logs" 
      FOR SELECT USING (
        EXISTS (
          SELECT 1 FROM "public"."profiles" 
          WHERE "profiles"."id" = auth.uid() AND "profiles"."role" = 'admin'
        )
      );
  END IF;
END $$;
