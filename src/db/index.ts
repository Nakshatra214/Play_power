import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const connectionString = process.env.DATABASE_URL;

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
