export type QuoteLine = { qty: number; unitPrice: number };

export const DEFAULT_SERVICE_CHARGE_BPS = 1000; // 10%
export const QUOTE_VAT_BPS = 1200; // 12%, added on top

/** subtotal → discount → service charge (10% of discounted) → delivery fee → VAT 12% on top. */
export function computeQuote(input: {
  lines: QuoteLine[];
  discountBps?: number;
  serviceChargeBps?: number;
  deliveryFee?: number;
}) {
  const subtotal = input.lines.reduce((s, l) => s + l.qty * l.unitPrice, 0);
  const discountAmount = Math.round((subtotal * (input.discountBps ?? 0)) / 10000);
  const discounted = subtotal - discountAmount;
  const serviceCharge = Math.round((discounted * (input.serviceChargeBps ?? DEFAULT_SERVICE_CHARGE_BPS)) / 10000);
  const deliveryFee = input.deliveryFee ?? 0;
  const preVat = discounted + serviceCharge + deliveryFee;
  const vat = Math.round((preVat * QUOTE_VAT_BPS) / 10000);
  return { subtotal, discountAmount, serviceCharge, deliveryFee, vat, total: preVat + vat };
}

/** Editing anything but a draft creates a new version; the old one is superseded. */
export function editCreatesNewVersion(status: string): boolean {
  return status !== "draft";
}

/** Accepting: opportunity → won; catering order with a 50% deposit. */
export function acceptanceOutcome(total: number) {
  return { opportunityStage: "won" as const, depositDue: Math.round(total / 2) };
}

export function canRespond(status: string): boolean {
  return status === "sent";
}

export function formatQuoteNumber(year: number, seq: number): string {
  return `Q-${year}-${seq.toString().padStart(4, "0")}`;
}
