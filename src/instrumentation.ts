export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (!process.env.DATABASE_URL) {
    console.log("[haraya] DATABASE_URL not set — running without a database");
    return;
  }
  const { bootstrapDatabase } = await import("./db/bootstrap");
  try {
    await bootstrapDatabase();
  } catch (err) {
    // Never log the connection string; the message from postgres.js does not include it.
    const message = err instanceof Error ? err.message : "unknown error";
    (globalThis as { __harayaBootstrapError?: string }).__harayaBootstrapError = message;
    console.error("[haraya] database bootstrap failed:", message);
  }
}
