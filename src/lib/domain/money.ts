/** All money is integer centavos. ₱1,234.50 === 123450. */
export function formatPeso(centavos: number): string {
  const sign = centavos < 0 ? "-" : "";
  const abs = Math.abs(Math.round(centavos));
  const pesos = Math.floor(abs / 100);
  const cents = abs % 100;
  return `${sign}₱${pesos.toLocaleString("en-US")}.${cents.toString().padStart(2, "0")}`;
}

/** Parse "1,234.50" or "₱95" into centavos. Returns null for invalid input. */
export function parsePeso(input: string): number | null {
  const cleaned = input.replace(/[₱,\s]/g, "");
  if (!/^-?\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const [whole, frac = ""] = cleaned.replace("-", "").split(".");
  const value = Number(whole) * 100 + Number(frac.padEnd(2, "0"));
  return cleaned.startsWith("-") ? -value : value;
}

export const TIME_ZONE = "Asia/Manila";

export function formatManila(date: Date | string, opts: Intl.DateTimeFormatOptions = {}): string {
  const d = typeof date === "string" ? new Date(date) : date;
  // dateStyle/timeStyle cannot be combined with component options (weekday, hour …): use them only as the default.
  const hasComponents = ["weekday", "year", "month", "day", "hour", "minute", "second"].some((k) => k in opts);
  // An explicit `undefined` (e.g. { timeStyle: undefined } for date only) removes that default.
  const merged: Intl.DateTimeFormatOptions = { ...(hasComponents ? {} : { dateStyle: "medium", timeStyle: "short" }), ...opts };
  for (const k of Object.keys(merged) as (keyof Intl.DateTimeFormatOptions)[]) if (merged[k] === undefined) delete merged[k];
  return new Intl.DateTimeFormat("en-PH", { ...merged, timeZone: TIME_ZONE }).format(d);
}

/** Minutes since local midnight in Manila (UTC+8, no DST). */
export function manilaMinutes(date: Date): number {
  const utcMinutes = date.getUTCHours() * 60 + date.getUTCMinutes();
  return (utcMinutes + 8 * 60) % (24 * 60);
}

/** YYYY-MM-DD for the Manila calendar day of `date`. */
export function manilaDateKey(date: Date): string {
  const shifted = new Date(date.getTime() + 8 * 3600_000);
  return shifted.toISOString().slice(0, 10);
}
