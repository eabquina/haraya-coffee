import { splitVat } from "./vat";
import { statutoryDiscount } from "./discount";

export type TotalsInput = {
  lineTotals: number[];
  deliveryFee?: number;
  /** VAT-inclusive amount covered by a Senior/PWD discount (clamped to the subtotal). */
  statutoryEligible?: number;
};

export type OrderTotals = {
  subtotal: number;
  discountTotal: number;
  vatable: number;
  vat: number;
  vatExempt: number;
  deliveryFee: number;
  total: number;
};

export function computeOrderTotals({ lineTotals, deliveryFee = 0, statutoryEligible = 0 }: TotalsInput): OrderTotals {
  const subtotal = lineTotals.reduce((a, b) => a + b, 0);
  const eligible = Math.max(0, Math.min(statutoryEligible, subtotal));
  const d = eligible > 0 ? statutoryDiscount(eligible) : null;
  const taxable = subtotal - eligible + deliveryFee;
  const { vatable, vat } = splitVat(taxable);
  const vatExempt = d ? d.amountDue : 0;
  const discountTotal = d ? d.discountTotal : 0;
  return {
    subtotal,
    discountTotal,
    vatable,
    vat,
    vatExempt,
    deliveryFee,
    total: taxable + vatExempt,
  };
}
