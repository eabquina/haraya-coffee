import { test, expect } from "vitest";
import path from "node:path";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import * as schema from "./schema";
import { runSeed } from "./seed";

// Integration check against a throwaway local database: SEEDCHECK_URL=postgres://… pnpm vitest run src/db/seed.localcheck.test.ts
test.skipIf(!process.env.SEEDCHECK_URL)("seed runs on a fresh database within budget", async () => {
  const client = postgres(process.env.SEEDCHECK_URL!, { max: 1, onnotice: () => {} });
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
  const t0 = Date.now();
  const stats = await runSeed(db as never);
  expect(Date.now() - t0).toBeLessThan(30_000);
  const [{ bytes }] = await client`select pg_database_size(current_database())::bigint as bytes`;
  expect(Number(bytes)).toBeLessThan(50 * 1024 * 1024);
  const [n] = await client`insert into customers (name) values ('Sequence check') returning id`;
  expect(n.id).toBeGreaterThan(400);
  expect(stats.orders).toBeGreaterThan(30_000);
  await client.end();
}, 180_000);
