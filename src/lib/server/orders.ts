import "server-only";
import { and, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import type { ModifierSnapshot } from "@/db/schema";
import { unitPrice, validateModifierSelection } from "@/lib/domain/pricing";
import { computeOrderTotals } from "@/lib/domain/order-totals";
import { maskStatutoryId } from "@/lib/domain/discount";
import { computeDeductions, saleMovements } from "@/lib/domain/inventory";
import { formatOrderNumber, NEXT_ORDER_SQL } from "@/lib/domain/order-number";
import { cashChange } from "@/lib/domain/shift";

type Tx = Parameters<Parameters<ReturnType<typeof db>["transaction"]>[0]>[0];

export const lineInputSchema = z.object({
  productId: z.number().int().positive(),
  variantId: z.number().int().positive().nullable().optional(),
  modifierIds: z.array(z.number().int().positive()).max(12).default([]),
  qty: z.number().int().min(1).max(50),
});
export type LineInput = z.infer<typeof lineInputSchema>;

export class OrderError extends Error {
  constructor(public issues: string[]) {
    super(issues.join(" "));
  }
}

type PricedLine = {
  productId: number;
  variantId: number | null;
  productName: string;
  variantName: string | null;
  modifiers: ModifierSnapshot[];
  modifierUsage: { inventoryItemId: number | null; inventoryQty: number | null }[];
  unitPrice: number;
  qty: number;
  lineTotal: number;
};

/** Prices every line from the database. Client-sent prices are never read. */
export async function priceLines(tx: Tx, branchId: number, lines: LineInput[]): Promise<PricedLine[]> {
  if (lines.length === 0) throw new OrderError(["Add at least one item."]);
  const productIds = [...new Set(lines.map((l) => l.productId))];
  const [prods, variants, links, bps] = await Promise.all([
    tx.select().from(schema.products).where(inArray(schema.products.id, productIds)),
    tx.select().from(schema.productVariants).where(inArray(schema.productVariants.productId, productIds)),
    tx.select().from(schema.productModifierGroups).where(inArray(schema.productModifierGroups.productId, productIds)),
    tx.select().from(schema.branchProducts).where(and(eq(schema.branchProducts.branchId, branchId), inArray(schema.branchProducts.productId, productIds))),
  ]);
  const groupIds = [...new Set(links.map((l) => l.groupId))];
  const [groups, mods] = groupIds.length
    ? await Promise.all([
        tx.select().from(schema.modifierGroups).where(inArray(schema.modifierGroups.id, groupIds)),
        tx.select().from(schema.modifiers).where(inArray(schema.modifiers.groupId, groupIds)),
      ])
    : [[], []];
  const issues: string[] = [];
  const priced: PricedLine[] = [];
  for (const line of lines) {
    const p = prods.find((x) => x.id === line.productId);
    const bp = bps.find((x) => x.productId === line.productId);
    if (!p || !p.isActive || !bp || !bp.isAvailable) {
      issues.push(`${p?.name ?? "An item"} isn't available at this branch.`);
      continue;
    }
    const pv = variants.filter((v) => v.productId === p.id);
    let variant = null as (typeof pv)[number] | null;
    if (pv.length > 0) {
      variant = pv.find((v) => v.id === line.variantId) ?? null;
      if (!variant) {
        issues.push(`Choose a size or option for ${p.name}.`);
        continue;
      }
    }
    const pGroups = links
      .filter((l) => l.productId === p.id)
      .map((l) => groups.find((g) => g.id === l.groupId)!)
      .filter(Boolean)
      .map((g) => ({ id: g.id, name: g.name, minSelect: g.minSelect, maxSelect: g.maxSelect, modifierIds: mods.filter((m) => m.groupId === g.id).map((m) => m.id) }));
    const errs = validateModifierSelection(pGroups, line.modifierIds);
    if (errs.length) {
      issues.push(...errs.map((e) => `${p.name}: ${e}`));
      continue;
    }
    const chosen = line.modifierIds.map((id) => mods.find((m) => m.id === id)!);
    const unit = unitPrice({ basePrice: p.basePrice, branchOverride: bp.priceOverride, variantDelta: variant?.priceDelta ?? 0, modifierDeltas: chosen.map((m) => m.priceDelta) });
    priced.push({
      productId: p.id,
      variantId: variant?.id ?? null,
      productName: p.name,
      variantName: variant?.name ?? null,
      modifiers: chosen.map((m) => ({ id: m.id, name: m.name, priceDelta: m.priceDelta })),
      modifierUsage: chosen.map((m) => ({ inventoryItemId: m.inventoryItemId, inventoryQty: m.inventoryQty })),
      unitPrice: unit,
      qty: line.qty,
      lineTotal: unit * line.qty,
    });
  }
  if (issues.length) throw new OrderError(issues);
  return priced;
}

/** Deducts (or, for a void, restores) recipe inventory for an order inside the caller's transaction. */
export async function applyInventory(tx: Tx, orderId: number, branchId: number, sign: -1 | 1, userId: number | null) {
  const lines = await tx.select().from(schema.orderLines).where(eq(schema.orderLines.orderId, orderId));
  if (lines.length === 0) return;
  const productIds = [...new Set(lines.map((l) => l.productId))];
  const recipes = await tx.select().from(schema.recipes).where(inArray(schema.recipes.productId, productIds));
  const modIds = [...new Set(lines.flatMap((l) => l.modifiers.map((m) => m.id)))];
  const mods = modIds.length ? await tx.select().from(schema.modifiers).where(inArray(schema.modifiers.id, modIds)) : [];
  const deductions = computeDeductions(
    lines.map((l) => ({
      productId: l.productId,
      variantId: l.variantId,
      qty: l.qty,
      modifiers: l.modifiers.map((m) => {
        const row = mods.find((x) => x.id === m.id);
        return { inventoryItemId: row?.inventoryItemId ?? null, inventoryQty: row?.inventoryQty ?? null };
      }),
    })),
    recipes.map((r) => ({ productId: r.productId, variantId: r.variantId, inventoryItemId: r.inventoryItemId, qty: r.qty })),
  );
  const moves = saleMovements(deductions, sign);
  if (moves.length === 0) return;
  for (const m of moves) {
    await tx
      .insert(schema.inventoryLevels)
      .values({ branchId, itemId: m.itemId, qty: m.qtyDelta })
      .onConflictDoUpdate({
        target: [schema.inventoryLevels.branchId, schema.inventoryLevels.itemId],
        set: { qty: sql`${schema.inventoryLevels.qty} + ${m.qtyDelta}`, updatedAt: new Date() },
      });
  }
  await tx.insert(schema.inventoryMovements).values(
    moves.map((m) => ({ branchId, itemId: m.itemId, qtyDelta: m.qtyDelta, reason: sign === -1 ? "sale" : "void", refType: "order", refId: orderId, userId })),
  );
}

export async function nextOrderNumber(tx: Tx, branchId: number, branchCode: string): Promise<string> {
  const rows = (await tx.execute(sql.raw(NEXT_ORDER_SQL.replace("$1", String(Number(branchId)))))) as unknown as { last_number: number }[];
  return formatOrderNumber(branchCode, Number(rows[0].last_number));
}

export type PlaceOrderInput = {
  branch: { id: number; code: string };
  channel: "pos" | "online";
  fulfillment: "dine_in" | "takeout" | "pickup" | "delivery";
  lines: LineInput[];
  customer?: { name: string; phone?: string | null; email?: string | null };
  deliveryAddress?: string | null;
  pickupAt?: Date | null;
  notes?: string | null;
  deliveryFee?: number;
  /** Senior/PWD: indexes of the lines that belong to the cardholder. */
  statutory?: { kind: "senior" | "pwd"; holderName: string; idNumber: string; lineIndexes: number[] } | null;
  payment?: { method: "cash" | "card" | "gcash" | "online_demo"; tendered?: number | null } | null;
  shiftId?: number | null;
  cashierId?: number | null;
  /** Online orders validate rules against the server-priced subtotal before saving. */
  check?: (subtotal: number) => string[];
};

/** Creates an order in one transaction: price, number, lines, discount, and (if paid) payment + inventory. */
export async function placeOrder(input: PlaceOrderInput) {
  return db().transaction(async (tx) => {
    const priced = await priceLines(tx, input.branch.id, input.lines);
    let statutoryEligible = 0;
    let last4: string | null = null;
    if (input.statutory) {
      const masked = maskStatutoryId(input.statutory.idNumber);
      if (!masked.ok) throw new OrderError([masked.error]);
      if (!input.statutory.holderName.trim()) throw new OrderError(["Enter the cardholder's name."]);
      last4 = masked.last4;
      statutoryEligible = input.statutory.lineIndexes.filter((i) => priced[i]).reduce((s, i) => s + priced[i].lineTotal, 0);
      if (statutoryEligible === 0) throw new OrderError(["Pick the items that belong to the cardholder."]);
    }
    const totals = computeOrderTotals({ lineTotals: priced.map((l) => l.lineTotal), deliveryFee: input.deliveryFee ?? 0, statutoryEligible });
    const ruleErrors = input.check?.(totals.subtotal) ?? [];
    if (ruleErrors.length) throw new OrderError(ruleErrors);

    let change = 0;
    let tendered: number | null = null;
    if (input.payment?.method === "cash") {
      tendered = input.payment.tendered ?? totals.total;
      try {
        change = cashChange(totals.total, tendered);
      } catch (e) {
        throw new OrderError([(e as Error).message]);
      }
    }

    const number = await nextOrderNumber(tx, input.branch.id, input.branch.code);
    const now = new Date();
    const paid = Boolean(input.payment);
    const [order] = await tx
      .insert(schema.orders)
      .values({
        number,
        branchId: input.branch.id,
        channel: input.channel,
        fulfillment: input.fulfillment,
        status: paid ? "paid" : "open",
        customerName: input.customer?.name ?? null,
        customerPhone: input.customer?.phone ?? null,
        customerEmail: input.customer?.email ?? null,
        deliveryAddress: input.deliveryAddress ?? null,
        pickupAt: input.pickupAt ?? null,
        ...totals,
        shiftId: input.shiftId ?? null,
        cashierId: input.cashierId ?? null,
        notes: input.notes ?? null,
        placedAt: now,
        paidAt: paid ? now : null,
      })
      .returning({ id: schema.orders.id, number: schema.orders.number, total: schema.orders.total });
    await tx.insert(schema.orderLines).values(
      priced.map((l) => ({
        orderId: order.id,
        productId: l.productId,
        variantId: l.variantId,
        productName: l.productName,
        variantName: l.variantName,
        modifiers: l.modifiers,
        unitPrice: l.unitPrice,
        qty: l.qty,
        lineTotal: l.lineTotal,
      })),
    );
    if (input.statutory && last4) {
      await tx.insert(schema.orderDiscounts).values({ orderId: order.id, kind: input.statutory.kind, holderName: input.statutory.holderName.trim(), idLast4: last4, amount: totals.discountTotal });
    }
    if (input.payment) {
      await tx.insert(schema.payments).values({ orderId: order.id, shiftId: input.shiftId ?? null, method: input.payment.method, amount: totals.total, tendered, change });
      await applyInventory(tx, order.id, input.branch.id, -1, input.cashierId ?? null);
    }
    return { ...order, totals, change };
  });
}

/** Voids a paid order and puts its recipe inventory back, in one transaction. */
export async function voidOrder(orderId: number, reason: string, userId: number) {
  return db().transaction(async (tx) => {
    const [o] = await tx.select().from(schema.orders).where(eq(schema.orders.id, orderId)).for("update");
    if (!o) throw new OrderError(["Order not found."]);
    if (o.status === "voided") throw new OrderError(["This order is already voided."]);
    const wasPaid = o.paidAt !== null;
    await tx.update(schema.orders).set({ status: "voided", voidedAt: new Date(), voidReason: reason }).where(eq(schema.orders.id, orderId));
    if (wasPaid) await applyInventory(tx, orderId, o.branchId, 1, userId);
    return o;
  });
}
