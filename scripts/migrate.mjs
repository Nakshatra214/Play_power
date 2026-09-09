import postgres from "postgres";
import fs from "node:fs";
import path from "node:path";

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

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error("DATABASE_URL not set");
  process.exit(1);
}

const sql = postgres(connectionString);

async function run() {
  try {
    const migration = fs.readFileSync("./drizzle/0001_search_indexes.sql", "utf8");
    console.log("Applying migration 0001_search_indexes.sql...");
    await sql.unsafe(migration);
    console.log("Migration executed successfully!");

    const indexes = await sql`
      SELECT indexname, tablename
      FROM pg_indexes
      WHERE tablename = 'listings';
    `;
    console.log("Current indexes on listings table:", indexes);
    await sql.end();
  } catch (err) {
    console.error("Migration error:", err);
    await sql.end();
    process.exit(1);
  }
}

run();
