import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

/**
 * Normalizes PostgreSQL connection string.
 * When a direct Supabase host (db.<ref>.supabase.co:5432) is supplied,
 * it only resolves to IPv6 addresses. Since Vercel / AWS Lambda functions
 * lack outbound IPv6 routing, this maps to the Supabase transaction connection
 * pooler on port 6543 (which has full IPv4 support).
 */
export function resolveConnectionString(url?: string): string | undefined {
  if (!url) return undefined;
  const match = url.match(
    /^postgresql:\/\/([^:]+):([^@]+)@db\.([a-z0-9]+)\.supabase\.co(?::\d+)?\/(.*)$/
  );
  if (match) {
    const [, user, pass, ref, db] = match;
    const poolerUser = user.includes(".") ? user : `${user}.${ref}`;
    const cleanDb = db.split("?")[0];
    return `postgresql://${poolerUser}:${pass}@aws-0-ap-south-1.pooler.supabase.com:6543/${cleanDb}?sslmode=require`;
  }
  return url;
}

const connectionString = resolveConnectionString(process.env.DATABASE_URL);

export const isDbConfigured = Boolean(
  connectionString && !connectionString.includes("[YOUR-PASSWORD]")
);

export const client = isDbConfigured && connectionString
  ? postgres(connectionString, {
      connect_timeout: 5,
      idle_timeout: 20,
      max: 2,
    })
  : null;
export const db = client ? drizzle(client, { schema }) : null;

export * from "./schema";
