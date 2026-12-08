import "server-only";
import postgres from "postgres";
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import * as schema from "./schema";

export type DB = PostgresJsDatabase<typeof schema>;

import { cleanDatabaseUrl, sslFor } from "./url";

export function isDbConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

const globalForDb = globalThis as unknown as { __harayaSql?: postgres.Sql; __harayaDb?: DB };

export function getSql(): postgres.Sql {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  if (!globalForDb.__harayaSql) {
    // `ssl: 'require'` = TLS without CA verification; pool max 5 per the role's limit.
    globalForDb.__harayaSql = postgres(cleanDatabaseUrl(url), {
      ssl: sslFor(url),
      max: 5,
      idle_timeout: 20,
      connect_timeout: 15,
    });
  }
  return globalForDb.__harayaSql;
}

/** Returns the Drizzle client, or null when no database is connected. */
export function getDb(): DB | null {
  if (!isDbConfigured()) return null;
  if (!globalForDb.__harayaDb) globalForDb.__harayaDb = drizzle(getSql(), { schema });
  return globalForDb.__harayaDb;
}

export function db(): DB {
  const d = getDb();
  if (!d) throw new Error("Database is not connected");
  return d;
}

export { schema };
