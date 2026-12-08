import { describe, expect, it } from "vitest";
import { splitVat } from "./vat";
import { computeOrderTotals } from "./order-totals";

describe("VAT-inclusive 12%", () => {
  it("splits ₱112.00 into ₱100.00 + ₱12.00", () => {
    expect(splitVat(11200)).toEqual({ vatable: 10000, vat: 1200 });
  });

  it("rounds vatable to the nearest centavo", () => {
    expect(splitVat(18000)).toEqual({ vatable: 16071, vat: 1929 });
  });

  it("loses no centavo across a 7-line order", () => {
    const lines = [16500, 19500, 9500, 12000, 29500, 7500, 21000];
    const total = lines.reduce((a, b) => a + b, 0);
    for (const l of lines) {
      const s = splitVat(l);
      expect(s.vatable + s.vat).toBe(l);
    }
    const t = computeOrderTotals({ lineTotals: lines });
    expect(t.subtotal).toBe(total);
    expect(t.vatable + t.vat).toBe(total);
    expect(t.total).toBe(total);
  });
});
