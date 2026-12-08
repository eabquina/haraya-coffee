import "server-only";
import { and, asc, desc, eq, inArray, or, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { audit, type SessionUser } from "@/lib/auth";
import { isBranchBound } from "@/lib/rbac";

type Tx = Parameters<Parameters<ReturnType<typeof db>["transaction"]>[0]>[0];

export class InvError extends Error {}

export type ActionResult = { ok: true; message?: string } | { ok: false; error: string };

export const MOVEMENT_REASONS = ["sale", "void", "receive", "transfer_in", "transfer_out", "count_adjust", "waste", "opening"] as const;
export const REASON_LABEL: Record<string, string> = {
  sale: "Sale",
  void: "Void",
  receive: "Received",
  transfer_in: "Transfer in",
  transfer_out: "Transfer out",
  count_adjust: "Count / adjustment",
  waste: "Waste",
  opening: "Opening balance",
};

const round3 = (n: number) => Math.round(n * 1000) / 1000;

/* ───────────── Branch scoping ───────────── */

export function canAccessBranch(user: SessionUser, branchId: number) {
  return isBranchBound(user.role) ? user.branchId === branchId : true;
}

export async function accessibleBranches(user: SessionUser) {
  const all = await db().select().from(schema.branches).orderBy(asc(schema.branches.id));
  return isBranchBound(user.role) ? all.filter((b) => b.id === user.branchId) : all;
}

/** The branch a page works on: own branch when bound, else `?branch=CODE`, else HQ. */
export async function resolveBranch(user: SessionUser, code?: string) {
  const branches = await accessibleBranches(user);
  const wanted = code?.toUpperCase();
  const branch = branches.find((b) => b.code === wanted) ?? branches.find((b) => b.code === "HQ") ?? branches[0];
  return { branches, branch, pickable: !isBranchBound(user.role) };
}

function assertBranch(user: SessionUser, branchId: number) {
  if (!canAccessBranch(user, branchId)) throw new InvError("You can only act on your own branch.");
}

/* ───────────── Reads ───────────── */

export async function getStock(branchId: number) {
  const rows = await db()
    .select({
      itemId: schema.inventoryItems.id,
      sku: schema.inventoryItems.sku,
      name: schema.inventoryItems.name,
      unit: schema.inventoryItems.unit,
      category: schema.inventoryItems.category,
      reorderPoint: schema.inventoryItems.reorderPoint,
      qty: schema.inventoryLevels.qty,
    })
    .from(schema.inventoryLevels)
    .innerJoin(schema.inventoryItems, eq(schema.inventoryItems.id, schema.inventoryLevels.itemId))
    .where(eq(schema.inventoryLevels.branchId, branchId))
    .orderBy(asc(schema.inventoryItems.name));
  return rows;
}

export async function listItems() {
  return db().select().from(schema.inventoryItems).orderBy(asc(schema.inventoryItems.name));
}

export async function getMovements(branchId: number, reason?: string) {
  const where = reason ? and(eq(schema.inventoryMovements.branchId, branchId), eq(schema.inventoryMovements.reason, reason)) : eq(schema.inventoryMovements.branchId, branchId);
  return db()
    .select({
      id: schema.inventoryMovements.id,
      createdAt: schema.inventoryMovements.createdAt,
      reason: schema.inventoryMovements.reason,
      qtyDelta: schema.inventoryMovements.qtyDelta,
      refType: schema.inventoryMovements.refType,
      item: schema.inventoryItems.name,
      unit: schema.inventoryItems.unit,
      user: schema.users.name,
    })
    .from(schema.inventoryMovements)
    .innerJoin(schema.inventoryItems, eq(schema.inventoryItems.id, schema.inventoryMovements.itemId))
    .leftJoin(schema.users, eq(schema.users.id, schema.inventoryMovements.userId))
    .where(where)
    .orderBy(desc(schema.inventoryMovements.createdAt), desc(schema.inventoryMovements.id))
    .limit(100);
}

export async function listSuppliers() {
  return db().select().from(schema.suppliers).orderBy(asc(schema.suppliers.name));
}

export async function listPurchaseOrders(user: SessionUser) {
  const d = db();
  const scope = isBranchBound(user.role) && user.branchId ? eq(schema.purchaseOrders.branchId, user.branchId) : undefined;
  const pos = await d
    .select({
      id: schema.purchaseOrders.id,
      number: schema.purchaseOrders.number,
      status: schema.purchaseOrders.status,
      createdAt: schema.purchaseOrders.createdAt,
      expectedAt: schema.purchaseOrders.expectedAt,
      receivedAt: schema.purchaseOrders.receivedAt,
      branchId: schema.purchaseOrders.branchId,
      branch: schema.branches.code,
      supplier: schema.suppliers.name,
    })
    .from(schema.purchaseOrders)
    .innerJoin(schema.branches, eq(schema.branches.id, schema.purchaseOrders.branchId))
    .innerJoin(schema.suppliers, eq(schema.suppliers.id, schema.purchaseOrders.supplierId))
    .where(scope)
    .orderBy(desc(schema.purchaseOrders.createdAt))
    .limit(60);
  const lines = pos.length
    ? await d
        .select({
          poId: schema.purchaseOrderLines.purchaseOrderId,
          qty: schema.purchaseOrderLines.qty,
          unitCost: schema.purchaseOrderLines.unitCost,
          item: schema.inventoryItems.name,
          unit: schema.inventoryItems.unit,
        })
        .from(schema.purchaseOrderLines)
        .innerJoin(schema.inventoryItems, eq(schema.inventoryItems.id, schema.purchaseOrderLines.itemId))
        .where(inArray(schema.purchaseOrderLines.purchaseOrderId, pos.map((p) => p.id)))
    : [];
  return pos.map((p) => {
    const ls = lines.filter((l) => l.poId === p.id);
    return { ...p, lines: ls, total: Math.round(ls.reduce((s, l) => s + l.qty * l.unitCost, 0)) };
  });
}

export async function listTransfers(user: SessionUser) {
  const d = db();
  const scope = isBranchBound(user.role) && user.branchId ? or(eq(schema.transfers.fromBranchId, user.branchId), eq(schema.transfers.toBranchId, user.branchId)) : undefined;
  const trs = await d.select().from(schema.transfers).where(scope).orderBy(desc(schema.transfers.createdAt)).limit(60);
  const branches = await d.select().from(schema.branches);
  const lines = trs.length
    ? await d
        .select({
          transferId: schema.transferLines.transferId,
          qty: schema.transferLines.qty,
          item: schema.inventoryItems.name,
          unit: schema.inventoryItems.unit,
        })
        .from(schema.transferLines)
        .innerJoin(schema.inventoryItems, eq(schema.inventoryItems.id, schema.transferLines.itemId))
        .where(inArray(schema.transferLines.transferId, trs.map((t) => t.id)))
    : [];
  const code = (id: number) => branches.find((b) => b.id === id)?.code ?? "?";
  return trs.map((t) => ({ ...t, fromCode: code(t.fromBranchId), toCode: code(t.toBranchId), lines: lines.filter((l) => l.transferId === t.id) }));
}

export async function listCounts(user: SessionUser) {
  const scope = isBranchBound(user.role) && user.branchId ? eq(schema.stockCounts.branchId, user.branchId) : undefined;
  const rows = await db()
    .select({
      id: schema.stockCounts.id,
      status: schema.stockCounts.status,
      createdAt: schema.stockCounts.createdAt,
      completedAt: schema.stockCounts.completedAt,
      branchId: schema.stockCounts.branchId,
      branch: schema.branches.code,
      lineCount: sql<number>`(select count(*)::int from stock_count_lines l where l.stock_count_id = ${schema.stockCounts.id})`,
      countedCount: sql<number>`(select count(counted_qty)::int from stock_count_lines l where l.stock_count_id = ${schema.stockCounts.id})`,
    })
    .from(schema.stockCounts)
    .innerJoin(schema.branches, eq(schema.branches.id, schema.stockCounts.branchId))
    .where(scope)
    .orderBy(desc(schema.stockCounts.createdAt))
    .limit(30);
  return rows;
}

export async function getCount(user: SessionUser, id: number) {
  const [count] = await db()
    .select({ id: schema.stockCounts.id, status: schema.stockCounts.status, branchId: schema.stockCounts.branchId, branch: schema.branches.code, createdAt: schema.stockCounts.createdAt })
    .from(schema.stockCounts)
    .innerJoin(schema.branches, eq(schema.branches.id, schema.stockCounts.branchId))
    .where(eq(schema.stockCounts.id, id));
  if (!count || !canAccessBranch(user, count.branchId)) return null;
  const lines = await db()
    .select({
      id: schema.stockCountLines.id,
      expectedQty: schema.stockCountLines.expectedQty,
      countedQty: schema.stockCountLines.countedQty,
      item: schema.inventoryItems.name,
      unit: schema.inventoryItems.unit,
    })
    .from(schema.stockCountLines)
    .innerJoin(schema.inventoryItems, eq(schema.inventoryItems.id, schema.stockCountLines.itemId))
    .where(eq(schema.stockCountLines.stockCountId, id))
    .orderBy(asc(schema.inventoryItems.name));
  return { count, lines };
}

/* ───────────── Writes (each runs in one transaction and audits) ───────────── */

async function move(tx: Tx, m: { branchId: number; itemId: number; delta: number; reason: string; refType?: string; refId?: number; userId: number }) {
  const delta = round3(m.delta);
  await tx
    .insert(schema.inventoryLevels)
    .values({ branchId: m.branchId, itemId: m.itemId, qty: delta })
    .onConflictDoUpdate({
      target: [schema.inventoryLevels.branchId, schema.inventoryLevels.itemId],
      set: { qty: sql`${schema.inventoryLevels.qty} + ${delta}`, updatedAt: new Date() },
    });
  await tx.insert(schema.inventoryMovements).values({
    branchId: m.branchId,
    itemId: m.itemId,
    qtyDelta: delta,
    reason: m.reason,
    refType: m.refType ?? null,
    refId: m.refId ?? null,
    userId: m.userId,
  });
}

async function nextNumber(tx: Tx, prefix: "PO" | "TR") {
  const year = new Date().getFullYear();
  const table = prefix === "PO" ? "purchase_orders" : "transfers";
  const like = `${prefix}-${year}-%`;
  const rows = await tx.execute(sql`select coalesce(max(substring(number from '[0-9]+$')::int), 0) as n from ${sql.raw(table)} where number like ${like}`);
  const n = Number((rows as unknown as { n: number }[])[0]?.n ?? 0) + 1;
  return `${prefix}-${year}-${String(n).padStart(4, "0")}`;
}

export async function adjustStock(user: SessionUser, input: { branchId: number; itemId: number; reason: "waste" | "count_adjust"; qty: number; note?: string }) {
  assertBranch(user, input.branchId);
  if (!Number.isFinite(input.qty) || input.qty === 0) throw new InvError("Enter a quantity other than zero.");
  const delta = input.reason === "waste" ? -Math.abs(input.qty) : input.qty;
  await db().transaction(async (tx) => {
    await move(tx, { branchId: input.branchId, itemId: input.itemId, delta, reason: input.reason, refType: "adjustment", userId: user.id });
  });
  await audit(user.id, `stock.${input.reason === "waste" ? "waste" : "adjusted"}`, "inventory", input.itemId, { branchId: input.branchId, delta, note: input.note || undefined });
}

export async function createPurchaseOrder(user: SessionUser, input: { branchId: number; supplierId: number; send: boolean; lines: { itemId: number; qty: number; unitCostCentavos: number }[] }) {
  assertBranch(user, input.branchId);
  if (input.lines.length === 0) throw new InvError("Add at least one line.");
  const d = db();
  const [supplier] = await d.select().from(schema.suppliers).where(eq(schema.suppliers.id, input.supplierId));
  if (!supplier) throw new InvError("Pick a supplier.");
  const result = await d.transaction(async (tx) => {
    const number = await nextNumber(tx, "PO");
    const [po] = await tx
      .insert(schema.purchaseOrders)
      .values({
        number,
        branchId: input.branchId,
        supplierId: input.supplierId,
        status: input.send ? "sent" : "draft",
        expectedAt: new Date(Date.now() + supplier.leadDays * 86_400_000),
        createdBy: user.id,
      })
      .returning();
    await tx.insert(schema.purchaseOrderLines).values(input.lines.map((l) => ({ purchaseOrderId: po.id, itemId: l.itemId, qty: l.qty, unitCost: l.unitCostCentavos })));
    return po;
  });
  await audit(user.id, "purchase_order.created", "purchase_order", result.id, { number: result.number, status: result.status, lines: input.lines.length });
  return result.number;
}

export async function receivePurchaseOrder(user: SessionUser, id: number) {
  const number = await db().transaction(async (tx) => {
    const [po] = await tx.select().from(schema.purchaseOrders).where(eq(schema.purchaseOrders.id, id)).for("update");
    if (!po) throw new InvError("Purchase order not found.");
    assertBranch(user, po.branchId);
    if (po.status !== "draft" && po.status !== "sent") throw new InvError(`This order is already ${po.status}.`);
    const lines = await tx.select().from(schema.purchaseOrderLines).where(eq(schema.purchaseOrderLines.purchaseOrderId, id));
    for (const l of lines) await move(tx, { branchId: po.branchId, itemId: l.itemId, delta: l.qty, reason: "receive", refType: "purchase_order", refId: id, userId: user.id });
    await tx.update(schema.purchaseOrders).set({ status: "received", receivedAt: new Date() }).where(eq(schema.purchaseOrders.id, id));
    return po.number;
  });
  await audit(user.id, "purchase_order.received", "purchase_order", id, { number });
  return number;
}

export async function cancelPurchaseOrder(user: SessionUser, id: number) {
  const [po] = await db().select().from(schema.purchaseOrders).where(eq(schema.purchaseOrders.id, id));
  if (!po) throw new InvError("Purchase order not found.");
  assertBranch(user, po.branchId);
  if (po.status !== "draft" && po.status !== "sent") throw new InvError(`This order is already ${po.status}.`);
  await db().update(schema.purchaseOrders).set({ status: "cancelled" }).where(eq(schema.purchaseOrders.id, id));
  await audit(user.id, "purchase_order.cancelled", "purchase_order", id, { number: po.number });
}

export async function createTransfer(user: SessionUser, input: { fromBranchId: number; toBranchId: number; lines: { itemId: number; qty: number }[] }) {
  if (input.fromBranchId === input.toBranchId) throw new InvError("Pick two different branches.");
  if (!canAccessBranch(user, input.fromBranchId) && !canAccessBranch(user, input.toBranchId)) throw new InvError("You can only request transfers for your own branch.");
  if (input.lines.length === 0) throw new InvError("Add at least one line.");
  const t = await db().transaction(async (tx) => {
    const number = await nextNumber(tx, "TR");
    const [row] = await tx.insert(schema.transfers).values({ number, fromBranchId: input.fromBranchId, toBranchId: input.toBranchId, status: "requested", createdBy: user.id }).returning();
    await tx.insert(schema.transferLines).values(input.lines.map((l) => ({ transferId: row.id, itemId: l.itemId, qty: l.qty })));
    return row;
  });
  await audit(user.id, "transfer.requested", "transfer", t.id, { number: t.number, from: input.fromBranchId, to: input.toBranchId });
  return t.number;
}

export async function dispatchTransfer(user: SessionUser, id: number) {
  const number = await db().transaction(async (tx) => {
    const [t] = await tx.select().from(schema.transfers).where(eq(schema.transfers.id, id)).for("update");
    if (!t) throw new InvError("Transfer not found.");
    assertBranch(user, t.fromBranchId);
    if (t.status !== "requested") throw new InvError(`This transfer is already ${t.status}.`);
    const lines = await tx.select().from(schema.transferLines).where(eq(schema.transferLines.transferId, id));
    for (const l of lines) await move(tx, { branchId: t.fromBranchId, itemId: l.itemId, delta: -l.qty, reason: "transfer_out", refType: "transfer", refId: id, userId: user.id });
    await tx.update(schema.transfers).set({ status: "in_transit", shippedAt: new Date() }).where(eq(schema.transfers.id, id));
    return t.number;
  });
  await audit(user.id, "transfer.shipped", "transfer", id, { number });
  return number;
}

export async function receiveTransfer(user: SessionUser, id: number) {
  const number = await db().transaction(async (tx) => {
    const [t] = await tx.select().from(schema.transfers).where(eq(schema.transfers.id, id)).for("update");
    if (!t) throw new InvError("Transfer not found.");
    assertBranch(user, t.toBranchId);
    if (t.status !== "in_transit") throw new InvError(t.status === "requested" ? "Dispatch it from the sending branch first." : `This transfer is already ${t.status}.`);
    const lines = await tx.select().from(schema.transferLines).where(eq(schema.transferLines.transferId, id));
    for (const l of lines) await move(tx, { branchId: t.toBranchId, itemId: l.itemId, delta: l.qty, reason: "transfer_in", refType: "transfer", refId: id, userId: user.id });
    await tx.update(schema.transfers).set({ status: "received", receivedAt: new Date() }).where(eq(schema.transfers.id, id));
    return t.number;
  });
  await audit(user.id, "transfer.received", "transfer", id, { number });
  return number;
}

export async function cancelTransfer(user: SessionUser, id: number) {
  const [t] = await db().select().from(schema.transfers).where(eq(schema.transfers.id, id));
  if (!t) throw new InvError("Transfer not found.");
  if (!canAccessBranch(user, t.fromBranchId) && !canAccessBranch(user, t.toBranchId)) throw new InvError("Not your branch.");
  if (t.status !== "requested") throw new InvError("Only requested transfers can be cancelled.");
  await db().update(schema.transfers).set({ status: "cancelled" }).where(eq(schema.transfers.id, id));
  await audit(user.id, "transfer.cancelled", "transfer", id, { number: t.number });
}

export async function startCount(user: SessionUser, branchId: number) {
  assertBranch(user, branchId);
  const d = db();
  const id = await d.transaction(async (tx) => {
    const [open] = await tx.select().from(schema.stockCounts).where(and(eq(schema.stockCounts.branchId, branchId), eq(schema.stockCounts.status, "open")));
    if (open) throw new InvError("This branch already has a count in progress.");
    const levels = await tx.select().from(schema.inventoryLevels).where(eq(schema.inventoryLevels.branchId, branchId));
    if (levels.length === 0) throw new InvError("This branch has no stock lines to count.");
    const [c] = await tx.insert(schema.stockCounts).values({ branchId, status: "open", createdBy: user.id }).returning();
    await tx.insert(schema.stockCountLines).values(levels.map((l) => ({ stockCountId: c.id, itemId: l.itemId, expectedQty: l.qty })));
    return c.id;
  });
  await audit(user.id, "stock_count.started", "stock_count", id, { branchId });
  return id;
}

/** Saves the counted quantities entered so far (blank = not counted yet). */
export async function saveCount(user: SessionUser, id: number, entries: { lineId: number; counted: number | null }[]) {
  const c = await getCountHeader(user, id);
  if (c.status !== "open") throw new InvError("This count is already posted.");
  await db().transaction(async (tx) => {
    for (const e of entries) {
      await tx
        .update(schema.stockCountLines)
        .set({ countedQty: e.counted })
        .where(and(eq(schema.stockCountLines.id, e.lineId), eq(schema.stockCountLines.stockCountId, id)));
    }
  });
}

async function getCountHeader(user: SessionUser, id: number) {
  const [c] = await db().select().from(schema.stockCounts).where(eq(schema.stockCounts.id, id));
  if (!c) throw new InvError("Count not found.");
  assertBranch(user, c.branchId);
  return c;
}

/** Posts a count: variance = counted − snapshot, applied as count_adjust movements. */
export async function postCount(user: SessionUser, id: number) {
  const variances = await db().transaction(async (tx) => {
    const [c] = await tx.select().from(schema.stockCounts).where(eq(schema.stockCounts.id, id)).for("update");
    if (!c) throw new InvError("Count not found.");
    assertBranch(user, c.branchId);
    if (c.status !== "open") throw new InvError("This count is already posted.");
    const lines = await tx.select().from(schema.stockCountLines).where(eq(schema.stockCountLines.stockCountId, id));
    const counted = lines.filter((l) => l.countedQty !== null);
    if (counted.length === 0) throw new InvError("Enter at least one counted quantity before posting.");
    let n = 0;
    for (const l of counted) {
      const v = round3((l.countedQty as number) - l.expectedQty);
      if (v === 0) continue;
      n++;
      await move(tx, { branchId: c.branchId, itemId: l.itemId, delta: v, reason: "count_adjust", refType: "stock_count", refId: id, userId: user.id });
    }
    await tx.update(schema.stockCounts).set({ status: "approved", completedAt: new Date() }).where(eq(schema.stockCounts.id, id));
    return n;
  });
  await audit(user.id, "stock_count.posted", "stock_count", id, { adjustments: variances });
  return variances;
}
