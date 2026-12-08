import { getDbStatus } from "@/lib/status";
import { latestMigrationTag } from "@/db/migrations";

export const dynamic = "force-dynamic";

export async function GET() {
  const s = await getDbStatus();
  const latest = latestMigrationTag();
  const body = {
    status: s.db === "error" ? "degraded" : "ok",
    db: s.db,
    seeded: s.seeded,
    migration: s.migration,
    latestMigration: latest,
    migrationsCurrent: s.migration !== null && s.migration === latest,
    time: new Date().toISOString(),
    ...(s.error ? { error: s.error } : {}),
  };
  return Response.json(body, { status: s.db === "error" ? 503 : 200, headers: { "cache-control": "no-store" } });
}
