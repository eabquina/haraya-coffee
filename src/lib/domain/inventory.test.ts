import { describe, expect, it } from "vitest";
import { computeDeductions, saleMovements, stockStatus } from "./inventory";

const recipes = [
  { productId: 1, variantId: null, inventoryItemId: 100, qty: 18 }, // espresso g
  { productId: 1, variantId: null, inventoryItemId: 101, qty: 200 }, // milk ml
  { productId: 1, variantId: 2, inventoryItemId: 101, qty: 280 }, // large uses more milk
  { productId: 1, variantId: null, inventoryItemId: 102, qty: 1 }, // cup
];

describe("recipe deductions", () => {
  it("uses variant rows over generic ones and adds modifiers", () => {
    const d = computeDeductions(
      [{ productId: 1, variantId: 2, qty: 2, modifiers: [{ inventoryItemId: 103, inventoryQty: 280 }] }],
      recipes,
    );
    expect(d.get(100)).toBe(36);
    expect(d.get(101)).toBe(560);
    expect(d.get(102)).toBe(2);
    expect(d.get(103)).toBe(560);
  });

  it("void reverses the sale exactly", () => {
    const d = computeDeductions([{ productId: 1, variantId: null, qty: 1, modifiers: [] }], recipes);
    const sale = saleMovements(d, -1);
    const reversal = saleMovements(d, 1);
    sale.forEach((m, i) => expect(m.qtyDelta + reversal[i].qtyDelta).toBe(0));
  });
});

describe("stock status", () => {
  it("flags low at or below the reorder point and negative as an error", () => {
    expect(stockStatus(10, 5)).toBe("ok");
    expect(stockStatus(5, 5)).toBe("low");
    expect(stockStatus(-1, 5)).toBe("negative");
  });
});
