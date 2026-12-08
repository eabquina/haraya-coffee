import path from "node:path";
import fs from "node:fs";

export const MIGRATIONS_FOLDER = path.join(process.cwd(), "drizzle");

export function latestMigrationTag(): string | null {
  try {
    const journal = JSON.parse(fs.readFileSync(path.join(MIGRATIONS_FOLDER, "meta", "_journal.json"), "utf8")) as {
      entries: { tag: string }[];
    };
    return journal.entries.at(-1)?.tag ?? null;
  } catch {
    return null;
  }
}
