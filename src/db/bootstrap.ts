import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { cleanDatabaseUrl, sslFor } from "./url";
import * as schema from "./schema";
import { runSeed } from "./seed";

const LOCK_KEY = 72_016_2016; // "Haraya, est. 2016"

import { MIGRATIONS_FOLDER, latestMigrationTag } from "./migrations";
export { latestMigrationTag };

/**
 * Runs once per server start (instrumentation.ts). One dedicated connection holds a session-level
 * advisory lock while migrations and the first-run seed run, so concurrent starts are safe.
 * Idempotent: migrations are tracked by Drizzle, the seed by app_meta.seeded_at.
 */
export async function bootstrapDatabase(): Promise<void> {
  const url = process.env.DATABASE_URL;
  if (!url) return;
  const sql = postgres(cleanDatabaseUrl(url), { ssl: sslFor(url), max: 1, onnotice: () => {} });
  const started = Date.now();
  try {
    await sql`select pg_advisory_lock(${LOCK_KEY})`;
    const db = drizzle(sql, { schema });
    await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
    const tag = latestMigrationTag();
    if (tag) {
      await sql`insert into app_meta (key, value) values ('migration', ${tag}) on conflict (key) do update set value = excluded.value, updated_at = now()`;
    }
    console.log(`[haraya] migrations up to date (${tag})`);
    const seeded = await sql`select value from app_meta where key = 'seeded_at'`;
    if (seeded.length === 0) {
      console.log("[haraya] seeding demo data…");
      const stats = await runSeed(db);
      console.log(`[haraya] seed complete in ${((Date.now() - started) / 1000).toFixed(1)}s`, stats);
    }
  } finally {
    await sql`select pg_advisory_unlock(${LOCK_KEY})`.catch(() => {});
    await sql.end({ timeout: 5 });
  }
}
