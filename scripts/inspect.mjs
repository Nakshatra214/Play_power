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
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

const supabase = createClient(supabaseUrl, supabaseKey);

async function inspect() {
  const tables = ["profiles", "listings", "listing_photos", "amenities", "listing_amenities", "reviews", "bookings"];
  for (const table of tables) {
    const { count, error } = await supabase.from(table).select("*", { count: "exact", head: true });
    if (error) {
      console.log(`Table [${table}]: error ->`, error.message);
    } else {
      console.log(`Table [${table}]: ${count} rows`);
    }
  }

  // Also inspect listing query directly
  const { data: listingData, error: listingError } = await supabase
    .from("listings")
    .select(`
      *,
      profiles!host_id (*),
      listing_photos (*),
      listing_amenities (
        amenities (*)
      ),
      reviews (
        *,
        profiles!author_id (*)
      )
    `)
    .eq("id", "b0000000-0000-0000-0000-000000000001")
    .single();

  if (listingError) {
    console.error("Listing query error:", listingError);
  } else {
    console.log("Listing query succeeded!");
    console.log("Photos count:", listingData.listing_photos?.length);
    console.log("Amenities count:", listingData.listing_amenities?.length);
    console.log("Reviews count:", listingData.reviews?.length);
    console.log("Host profile:", listingData.profiles?.full_name);
  }
}

inspect().catch(console.error);
