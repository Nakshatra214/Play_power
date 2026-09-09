import "server-only";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://demo-project.supabase.co";
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

export const isSupabaseAdminConfigured = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL && 
  process.env.SUPABASE_SERVICE_ROLE_KEY &&
  !process.env.NEXT_PUBLIC_SUPABASE_URL.includes("demo-project")
);

if (!supabaseServiceKey && process.env.NODE_ENV === "production") {
  console.warn("⚠️ SUPABASE_SERVICE_ROLE_KEY is not defined in production server environment.");
}

/**
 * Server-only Supabase client with elevated administrative privileges.
 * NEVER import this file into client components or browser bundles.
 */
export const supabaseAdmin = createClient(
  supabaseUrl,
  supabaseServiceKey || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "dummy-key",
  {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  }
);
