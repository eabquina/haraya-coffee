export type RecipeRow = { productId: number; variantId: number | null; inventoryItemId: number; qty: number };
export type ModifierUsage = { inventoryItemId: number | null; inventoryQty: number | null };
export type SoldLine = { productId: number; variantId: number | null; qty: number; modifiers: ModifierUsage[] };

/**
 * Inventory to deduct for paid lines: recipe rows (generic rows plus rows for the chosen variant;
 * a variant row for the same item replaces the generic one) plus modifier usage, times quantity.
 */
export function computeDeductions(lines: SoldLine[], recipes: RecipeRow[]): Map<number, number> {
  const out = new Map<number, number>();
  const add = (item: number, q: number) => out.set(item, round3((out.get(item) ?? 0) + q));
  for (const line of lines) {
    const rows = recipes.filter((r) => r.productId === line.productId);
    const variantRows = rows.filter((r) => r.variantId !== null && r.variantId === line.variantId);
    const overridden = new Set(variantRows.map((r) => r.inventoryItemId));
    const generic = rows.filter((r) => r.variantId === null && !overridden.has(r.inventoryItemId));
    for (const r of [...generic, ...variantRows]) add(r.inventoryItemId, r.qty * line.qty);
    for (const m of line.modifiers) {
      if (m.inventoryItemId && m.inventoryQty) add(m.inventoryItemId, m.inventoryQty * line.qty);
    }
  }
  return out;
}

/** Movements for a sale are negative; a void reverses them exactly. */
export function saleMovements(deductions: Map<number, number>, sign: -1 | 1 = -1) {
  return [...deductions.entries()].map(([itemId, q]) => ({ itemId, qtyDelta: round3(sign * q) }));
}

export type StockStatus = "ok" | "low" | "negative";

/** Stock may go negative (sales are never blocked); negative is an error state to resolve. */
export function stockStatus(qty: number, reorderPoint: number): StockStatus {
  if (qty < 0) return "negative";
  if (qty <= reorderPoint) return "low";
  return "ok";
}

function round3(n: number) {
  return Math.round(n * 1000) / 1000;
}
