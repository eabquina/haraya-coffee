/** Philippine VAT is 12% and menu prices are VAT-inclusive. */
export const VAT_RATE_BPS = 1200;

/** Split a VAT-inclusive amount: vatable = round(total / 1.12), vat = total − vatable. */
export function splitVat(total: number): { vatable: number; vat: number } {
  const vatable = Math.round((total * 100) / 112);
  return { vatable, vat: total - vatable };
}
