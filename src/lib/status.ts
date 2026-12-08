import "server-only";
import { getSql, isDbConfigured } from "@/db";

export type DbStatus = {
  db: "not-configured" | "ok" | "error";
  seeded: boolean;
  migration: string | null;
  error?: string;
};

let seededSeen = false;

/** Cheap check used by health and by every page gate. Never throws. */
export async function getDbStatus(): Promise<DbStatus> {
  if (!isDbConfigured()) return { db: "not-configured", seeded: false, migration: null };
  try {
    const rows = await getSql()<{ key: string; value: string }[]>`select key, value from app_meta where key in ('seeded_at', 'migration')`;
    const meta = Object.fromEntries(rows.map((r) => [r.key, r.value]));
    if (meta.seeded_at) seededSeen = true;
    return { db: "ok", seeded: Boolean(meta.seeded_at), migration: meta.migration ?? null };
  } catch (err) {
    const bootErr = (globalThis as { __harayaBootstrapError?: string }).__harayaBootstrapError;
    // app_meta missing = migrations still running on first boot
    const msg = err instanceof Error ? err.message : "unknown";
    if (/relation .*app_meta.* does not exist/.test(msg)) return { db: "ok", seeded: false, migration: null, error: bootErr };
    return { db: "error", seeded: false, migration: null, error: bootErr ?? "Database unreachable" };
  }
}

/** "ready" once the seed has run; pages show a setting-up screen before that. */
export async function getSiteState(): Promise<"not-configured" | "setting-up" | "error" | "ready"> {
  if (!isDbConfigured()) return "not-configured";
  if (seededSeen) return "ready";
  const s = await getDbStatus();
  if (s.db === "error") return "error";
  return s.seeded ? "ready" : "setting-up";
}
