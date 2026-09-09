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

// Load env files
loadEnvFile(path.resolve(process.cwd(), ".env.local"));
loadEnvFile(path.resolve(process.cwd(), ".env"));

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.error("❌ Error: NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY is not defined in environment.");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function main() {
  console.log("==========================================");
  console.log("  🔍 Pinging Supabase PostgreSQL Database ");
  console.log("==========================================");
  console.log(`Endpoint: ${supabaseUrl}`);

  const start = Date.now();
  const { data, error } = await supabase
    .from("listings")
    .select("id, title, property_type, price_per_night, status")
    .limit(1);

  const duration = Date.now() - start;

  if (error) {
    console.error(`❌ Connection failed: ${error.message} (${error.code || "N/A"})`);
    process.exit(1);
  }

  console.log(`✅ Connection SUCCESSFUL! (Latency: ${duration}ms)`);
  if (data && data.length > 0) {
    console.log("📌 Verified Live Record:");
    console.log(`   ID:            ${data[0].id}`);
    console.log(`   Title:         ${data[0].title}`);
    console.log(`   Property Type: ${data[0].property_type}`);
    console.log(`   Price/Night:   $${data[0].price_per_night}`);
    console.log(`   Status:        ${data[0].status}`);
  } else {
    console.log("⚠️ Table is reachable but currently empty.");
  }
  console.log("==========================================");
}

main().catch((err) => {
  console.error("❌ Unexpected error:", err);
  process.exit(1);
});
