import { describe, expect, it } from "vitest";
import { assertOpenShift, cashChange, expectedCash } from "./shift";

describe("shift cash", () => {
  it("expected = float + cash tendered − change", () => {
    expect(expectedCash(200000, [{ tendered: 50000, change: 15500 }, { tendered: 20000, change: 0 }])).toBe(254500);
  });
  it("blocks payments without an open shift", () => {
    expect(() => assertOpenShift(null)).toThrow();
    expect(() => assertOpenShift({ status: "closed" })).toThrow();
    expect(() => assertOpenShift({ status: "open" })).not.toThrow();
  });
  it("computes change", () => {
    expect(cashChange(34500, 50000)).toBe(15500);
    expect(() => cashChange(34500, 30000)).toThrow();
  });
});
