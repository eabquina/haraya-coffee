import { describe, expect, it } from "vitest";
import { maskStatutoryId, statutoryDiscount } from "./discount";
import { computeOrderTotals } from "./order-totals";

describe("Senior/PWD discount", () => {
  it("₱180.00 → ₱128.57", () => {
    const d = statutoryDiscount(18000);
    expect(d.base).toBe(16071);
    expect(d.twentyPercent).toBe(3214);
    expect(d.amountDue).toBe(12857);
    expect(d.discountTotal).toBe(5143);
  });

  it("is VAT-exempt on the eligible part only", () => {
    const t = computeOrderTotals({ lineTotals: [18000, 11200], statutoryEligible: 18000 });
    expect(t.vatExempt).toBe(12857);
    expect(t.vatable).toBe(10000);
    expect(t.vat).toBe(1200);
    expect(t.total).toBe(12857 + 11200);
    expect(t.subtotal - t.discountTotal).toBe(t.total);
  });

  it("requires an ID and stores only the last 4", () => {
    expect(maskStatutoryId("")).toEqual({ ok: false, error: expect.any(String) });
    expect(maskStatutoryId("QC-SC 0012-3456")).toEqual({ ok: true, last4: "3456" });
  });
});
