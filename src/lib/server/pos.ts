import "server-only";
import { and, asc, desc, eq, gte, inArray, ne } from "drizzle-orm";
import { db, schema } from "@/db";
import type { SessionUser } from "@/lib/auth";
import { isBranchBound } from "@/lib/rbac";
import { listBranches } from "@/lib/server/menu";
import { expectedCash } from "@/lib/domain/shift";
import { manilaDateKey } from "@/lib/domain/money";

export type Branch = typeof schema.branches.$inferSelect;

/** Branch this user may work on: their own if branch-bound, otherwise `?branch=CODE` (default MKT, never HQ). */
export async function resolveBranch(user: SessionUser, code?: string | null): Promise<{ branch: Branch | null; options: Branch[] }> {
  const retail = await listBranches({ retailOnly: true });
  if (isBranchBound(user.role)) {
    return { branch: retail.find((b) => b.id === user.branchId) ?? null, options: [] };
  }
  const wanted = code?.toUpperCase();
  const branch = retail.find((b) => b.code === wanted) ?? retail.find((b) => b.code === "MKT") ?? retail[0] ?? null;
  return { branch, options: retail };
}

/** Same rule for server actions, using an id sent by the client. Returns null when the user may not act on it. */
export async function authorizeBranch(user: SessionUser, branchId: number): Promise<Branch | null> {
  if (isBranchBound(user.role) && user.branchId !== branchId) return null;
  const retail = await listBranches({ retailOnly: true });
  return retail.find((b) => b.id === branchId) ?? null;
}

export async function getOpenShift(branchId: number) {
  const [s] = await db()
    .select({ shift: schema.shifts, openedBy: schema.users.name })
    .from(schema.shifts)
    .innerJoin(schema.users, eq(schema.users.id, schema.shifts.userId))
    .where(and(eq(schema.shifts.branchId, branchId), eq(schema.shifts.status, "open")))
    .orderBy(desc(schema.shifts.openedAt))
    .limit(1);
  return s ?? null;
}

/** Cash payments on non-voided orders of a shift, and the resulting expected drawer cash. */
export async function shiftCash(shiftId: number, openingFloat: number) {
  const rows = await db()
    .select({ tendered: schema.payments.tendered, change: schema.payments.change, amount: schema.payments.amount })
    .from(schema.payments)
    .innerJoin(schema.orders, eq(schema.orders.id, schema.payments.orderId))
    .where(and(eq(schema.payments.shiftId, shiftId), eq(schema.payments.method, "cash"), ne(schema.orders.status, "voided")));
  const cash = rows.map((r) => ({ tendered: r.tendered ?? r.amount, change: r.change }));
  return { expected: expectedCash(openingFloat, cash), cashSales: cash.reduce((s, p) => s + p.tendered - p.change, 0), count: cash.length };
}

export type ShiftOrder = {
  id: number;
  number: string;
  total: number;
  status: string;
  placedAt: Date;
  method: string | null;
  voidReason: string | null;
};

export async function getShiftOrders(shiftId: number, limit = 12): Promise<ShiftOrder[]> {
  const rows = await db()
    .select({
      id: schema.orders.id,
      number: schema.orders.number,
      total: schema.orders.total,
      status: schema.orders.status,
      placedAt: schema.orders.placedAt,
      voidReason: schema.orders.voidReason,
      method: schema.payments.method,
    })
    .from(schema.orders)
    .leftJoin(schema.payments, eq(schema.payments.orderId, schema.orders.id))
    .where(eq(schema.orders.shiftId, shiftId))
    .orderBy(desc(schema.orders.placedAt))
    .limit(limit);
  return rows;
}

export type KitchenOrder = {
  id: number;
  number: string;
  channel: string;
  fulfillment: string;
  status: string;
  customerName: string | null;
  notes: string | null;
  placedAt: Date;
  pickupAt: Date | null;
  lines: { id: number; qty: number; name: string; variant: string | null; modifiers: string[] }[];
};

export const KITCHEN_STATUSES = ["paid", "preparing", "ready"] as const;

/** Paid, preparing and ready orders placed today (Manila) at a branch, oldest first. */
export async function getKitchenQueue(branchId: number): Promise<KitchenOrder[]> {
  const start = new Date(`${manilaDateKey(new Date())}T00:00:00+08:00`);
  const orders = await db()
    .select()
    .from(schema.orders)
    .where(and(eq(schema.orders.branchId, branchId), inArray(schema.orders.status, [...KITCHEN_STATUSES]), gte(schema.orders.placedAt, start)))
    .orderBy(asc(schema.orders.placedAt));
  if (orders.length === 0) return [];
  const lines = await db()
    .select()
    .from(schema.orderLines)
    .where(inArray(schema.orderLines.orderId, orders.map((o) => o.id)))
    .orderBy(asc(schema.orderLines.id));
  return orders.map((o) => ({
    id: o.id,
    number: o.number,
    channel: o.channel,
    fulfillment: o.fulfillment,
    status: o.status,
    customerName: o.customerName,
    notes: o.notes,
    placedAt: o.placedAt,
    pickupAt: o.pickupAt,
    lines: lines
      .filter((l) => l.orderId === o.id)
      .map((l) => ({ id: l.id, qty: l.qty, name: l.productName, variant: l.variantName, modifiers: l.modifiers.map((m) => m.name) })),
  }));
}

export const NEXT_STATUS: Record<string, string> = { paid: "preparing", preparing: "ready", ready: "completed" };
