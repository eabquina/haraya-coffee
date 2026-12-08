/** Strip `sslmode` from the connection string; TLS is configured on the client (`ssl: 'require'`). */
export function cleanDatabaseUrl(url: string): string {
  const u = new URL(url);
  u.searchParams.delete("sslmode");
  return u.toString();
}

/** TLS without CA verification for the hosted database; plain TCP only for a local dev Postgres. */
export function sslFor(url: string): false | "require" {
  return /^(localhost|127\.0\.0\.1)$/.test(new URL(url).hostname) ? false : "require";
}
