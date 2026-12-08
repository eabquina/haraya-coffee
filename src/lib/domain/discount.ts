import { splitVat } from "./vat";

export type StatutoryKind = "senior" | "pwd";

/**
 * Senior citizen / PWD discount (RA 9994 / RA 10754 style):
 * remove VAT from the eligible amount, then take 20% off. The remainder is VAT-exempt.
 * ₱180.00 → base ₱160.71 → less 20% (₱32.14) → ₱128.57 due.
 */
export function statutoryDiscount(eligibleInclusive: number) {
  const { vatable: base, vat: vatRemoved } = splitVat(eligibleInclusive);
  const twentyPercent = Math.round(base * 0.2);
  const amountDue = base - twentyPercent;
  return {
    base,
    vatRemoved,
    twentyPercent,
    amountDue,
    /** Total reduction shown on the receipt. */
    discountTotal: eligibleInclusive - amountDue,
  };
}

/** Senior/PWD ID is required; only the last 4 characters are ever stored. */
export function maskStatutoryId(rawId: string): { ok: true; last4: string } | { ok: false; error: string } {
  const cleaned = rawId.replace(/[^0-9A-Za-z]/g, "");
  if (cleaned.length < 4) return { ok: false, error: "Enter the Senior Citizen or PWD ID number." };
  return { ok: true, last4: cleaned.slice(-4).toUpperCase() };
}
