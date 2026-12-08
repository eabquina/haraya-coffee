import { describe, expect, it } from "vitest";
import { acceptanceOutcome, computeQuote, editCreatesNewVersion, formatQuoteNumber } from "./quotation";

describe("quotation math", () => {
  it("applies discount, then 10% service charge, then delivery, then 12% VAT on top", () => {
    const q = computeQuote({ lines: [{ qty: 50, unitPrice: 45000 }], discountBps: 1000, deliveryFee: 150000 });
    expect(q.subtotal).toBe(2250000);
    expect(q.discountAmount).toBe(225000);
    expect(q.serviceCharge).toBe(202500);
    expect(q.vat).toBe(Math.round((2025000 + 202500 + 150000) * 0.12));
    expect(q.total).toBe(2025000 + 202500 + 150000 + q.vat);
  });
  it("versions sent quotes", () => {
    expect(editCreatesNewVersion("draft")).toBe(false);
    expect(editCreatesNewVersion("sent")).toBe(true);
  });
  it("accepting wins the opportunity with a 50% deposit", () => {
    expect(acceptanceOutcome(2661600)).toEqual({ opportunityStage: "won", depositDue: 1330800 });
  });
  it("formats Q-2026-0042", () => {
    expect(formatQuoteNumber(2026, 42)).toBe("Q-2026-0042");
  });
});
