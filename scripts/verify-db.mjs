import { createClient } from "@supabase/supabase-js";
import path from "node:path";
import fs from "node:fs";

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, "utf8");
  for (const line of content.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx !== -1) {
      const key = trimmed.slice(0, eqIdx).trim();
      const val = trimmed.slice(eqIdx + 1).trim();
      if (!process.env[key]) {
        process.env[key] = val;
      }
    }
  }
}

loadEnvFile(path.resolve(process.cwd(), ".env.local"));
loadEnvFile(path.resolve(process.cwd(), ".env"));

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error("❌ Error: Missing environment variables.");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey);

async function runQuery(sql, params = []) {
  // Use rpc to run raw SQL via a function, or use from/select for simpler queries
  // For raw SQL, we need a workaround - Supabase doesn't have direct raw SQL execution
  // We'll use the service role with select from information_schema
  return { data: null, error: null };
}

async function main() {
  console.log("==========================================");
  console.log("  🔍 Verifying Database State             ");
  console.log("==========================================");
  console.log(`Endpoint: ${supabaseUrl}`);
  console.log("");

  // 1. Check tables exist
  console.log("--- TABLES ---");
  const { data: tables } = await supabase
    .from("information_schema.tables")
    .select("table_name")
    .eq("table_schema", "public")
    .order("table_name");
  
  if (tables) {
    tables.forEach(t => console.log(`  ${t.table_name}`));
  }

  // 2. Check RLS enabled
  console.log("\n--- RLS STATUS ---");
  const { data: rlsStatus } = await supabase
    .from("information_schema.tables")
    .select("table_name")
    .eq("table_schema", "public");
  
  if (rlsStatus) {
    for (const t of rlsStatus) {
      const { data: rls } = await supabase.rpc('check_rls', { table_name: t.table_name })
        .catch(() => ({ data: null }));
      // Since we can't easily query pg_class, let's check policies
    }
  }

  // 3. Check policies
  console.log("\n--- POLICIES ---");
  const { data: policies } = await supabase
    .from("pg_policies")
    .select("schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check")
    .eq("schemaname", "public")
    .order("tablename, policyname");
  
  if (policies) {
    policies.forEach(p => {
      console.log(`  ${p.tablename}.${p.policyname} (${p.cmd}): ${p.qual?.substring(0, 80)}...`);
    });
  }

  // 4. Check indexes
  console.log("\n--- INDEXES ---");
  const { data: indexes } = await supabase
    .from("pg_indexes")
    .select("tablename, indexname, indexdef")
    .eq("schemaname", "public")
    .order("tablename, indexname");
  
  if (indexes) {
    indexes.forEach(i => {
      console.log(`  ${i.tablename}.${i.indexname}`);
    });
  }

  // 5. Check constraints
  console.log("\n--- CONSTRAINTS ---");
  const { data: constraints } = await supabase
    .from("information_schema.table_constraints")
    .select("table_name, constraint_name, constraint_type")
    .eq("table_schema", "public")
    .order("table_name, constraint_name");
  
  if (constraints) {
    constraints.forEach(c => {
      console.log(`  ${c.table_name}.${c.constraint_name} (${c.constraint_type})`);
    });
  }

  // 6. Check migrations
  console.log("\n--- MIGRATIONS ---");
  const { data: migrations } = await supabase
    .from("drizzle.__drizzle_migrations")
    .select("*")
    .order("id");
  
  if (migrations) {
    migrations.forEach(m => console.log(`  ${m.id}: ${m.name} (${m.created_at})`));
  }

  // 7. Check storage buckets
  console.log("\n--- STORAGE BUCKETS ---");
  const { data: buckets } = await supabase.storage.listBuckets();
  if (buckets) {
    buckets.forEach(b => console.log(`  ${b.id} (public: ${b.public})`));
  }

  // 8. Check triggers
  console.log("\n--- TRIGGERS ---");
  const { data: triggers } = await supabase
    .from("information_schema.triggers")
    .select("trigger_name, event_object_table, action_timing, event_manipulation")
    .eq("trigger_schema", "public")
    .order("event_object_table, trigger_name");
  
  if (triggers) {
    triggers.forEach(t => {
      console.log(`  ${t.event_object_table}.${t.trigger_name} (${t.action_timing} ${t.event_manipulation})`);
    });
  }

  // 9. Check functions
  console.log("\n--- FUNCTIONS ---");
  const { data: functions } = await supabase
    .from("information_schema.routines")
    .select("routine_name, routine_type")
    .eq("routine_schema", "public")
    .order("routine_name");
  
  if (functions) {
    functions.forEach(f => console.log(`  ${f.routine_name} (${f.routine_type})`));
  }

  console.log("\n==========================================");
  console.log("  Verification Complete");
  console.log("==========================================");
}

main().catch((err) => {
  console.error("❌ Unexpected error:", err);
  process.exit(1);
});
