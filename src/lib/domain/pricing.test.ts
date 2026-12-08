import { describe, expect, it } from "vitest";
import { unitPrice, validateModifierSelection } from "./pricing";

const groups = [
  { id: 1, name: "Milk", minSelect: 1, maxSelect: 1, modifierIds: [10, 11, 12] },
  { id: 2, name: "Extras", minSelect: 0, maxSelect: 2, modifierIds: [20, 21, 22] },
];

describe("modifier rules", () => {
  it("accepts a valid selection", () => {
    expect(validateModifierSelection(groups, [11, 20])).toEqual([]);
  });
  it("enforces min", () => {
    expect(validateModifierSelection(groups, [])).toContain("Choose at least 1 for Milk.");
  });
  it("enforces max", () => {
    expect(validateModifierSelection(groups, [10, 20, 21, 22])).toContain("Choose at most 2 for Extras.");
  });
  it("rejects unknown options", () => {
    expect(validateModifierSelection(groups, [10, 99]).length).toBe(1);
  });
});

describe("unit price", () => {
  it("adds variant and modifier deltas to the base", () => {
    expect(unitPrice({ basePrice: 16500, variantDelta: 3000, modifierDeltas: [2000, 0] })).toBe(21500);
  });
  it("uses the branch override in place of the base", () => {
    expect(unitPrice({ basePrice: 16500, branchOverride: 17500, variantDelta: 3000 })).toBe(20500);
  });
});
