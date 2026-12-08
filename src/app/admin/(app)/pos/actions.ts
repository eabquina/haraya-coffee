"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { audit, requireArea } from "@/lib/auth";
import { parsePeso } from "@/lib/domain/money";
import type { OrderTotals } from "@/lib/domain/order-totals";
import { OrderError, lineInputSchema, placeOrder, voidOrder } from "@/lib/server/orders";
import { authorizeBranch, getOpenShift, shiftCash } from "@/lib/server/pos";

export type ActionResult<T = undefined> = ({ ok: true } & (T extends undefined ? object : { data: T })) | { ok: false; error: string };

const fail = (error: string) => ({ ok: false as const, error });
const zodMsg = (e: z.ZodError) => e.issues[0]?.message ?? "Check the form and try again.";

const pesoField = z.string().trim().max(14).transform((v, ctx) => {
  const n = parsePeso(v);
  if (n === null || n < 0 || n > 100_000_000) {
    ctx.addIssue({ code: "custom", message: "Enter a peso amount like 2,000 or 2000.50." });
    return z.NEVER;
  }
  return n;
});

export async function openShiftAction(input: { branchId: number; openingFloat: string }): Promise<ActionResult<{ shiftId: number }>> {
  const user = await requireArea("pos");
  const p = z.object({ branchId: z.number().int().positive(), openingFloat: pesoField }).safeParse(input);
  if (!p.success) return fail(zodMsg(p.error));
  const branch = await authorizeBranch(user, p.data.branchId);
  if (!branch) return fail("You can't work on that branch.");
  if (await getOpenShift(branch.id)) return fail("A shift is already open at this branch.");
  const [s] = await db()
    .insert(schema.shifts)
    .values({ branchId: branch.id, userId: user.id, status: "open", openingFloat: p.data.openingFloat })
    .returning({ id: schema.shifts.id });
  await audit(user.id, "shift.open", "shift", s.id, { branch: branch.code, openingFloat: p.data.openingFloat });
  revalidatePath("/admin/pos");
  return { ok: true, data: { shiftId: s.id } };
}

const chargeSchema = z.object({
  branchId: z.number().int().positive(),
  fulfillment: z.enum(["dine_in", "takeout"]),
  lines: z.array(lineInputSchema).min(1, "Add at least one item.").max(40),
  notes: z.string().trim().max(200).optional(),
  statutory: z
    .object({
      kind: z.enum(["senior", "pwd"]),
      holderName: z.string().trim().min(2, "Enter the cardholder's name.").max(80),
      idNumber: z.string().trim().min(4, "Enter the Senior Citizen or PWD ID number.").max(30),
      lineIndexes: z.array(z.number().int().min(0).max(39)).min(1, "Pick the items that belong to the cardholder."),
    })
    .nullable(),
  method: z.enum(["cash", "card", "gcash"]),
  tendered: z.string().trim().max(14).optional(),
});

export type ChargeResult = {
  orderId: number;
  number: string;
  total: number;
  change: number;
  tendered: number | null;
  method: "cash" | "card" | "gcash";
  paidAt: string;
  totals: OrderTotals;
};

export async function chargeAction(input: z.input<typeof chargeSchema>): Promise<ActionResult<ChargeResult>> {
  const user = await requireArea("pos");
  const p = chargeSchema.safeParse(input);
  if (!p.success) return fail(zodMsg(p.error));
  const d = p.data;
  const branch = await authorizeBranch(user, d.branchId);
  if (!branch) return fail("You can't work on that branch.");
  const open = await getOpenShift(branch.id);
  if (!open) return fail("Open a shift before taking payments.");
  let tendered: number | null = null;
  if (d.method === "cash") {
    tendered = parsePeso(d.tendered ?? "");
    if (tendered === null) return fail("Enter the cash tendered.");
  }
  try {
    const r = await placeOrder({
      branch: { id: branch.id, code: branch.code },
      channel: "pos",
      fulfillment: d.fulfillment,
      lines: d.lines,
      notes: d.notes || null,
      statutory: d.statutory,
      payment: { method: d.method, tendered },
      shiftId: open.shift.id,
      cashierId: user.id,
    });
    await audit(user.id, "order.pos_sale", "order", r.id, { number: r.number, total: r.total, method: d.method, discount: r.totals.discountTotal });
    revalidatePath("/admin/pos");
    revalidatePath("/admin/kitchen");
    return { ok: true, data: { orderId: r.id, number: r.number, total: r.total, change: r.change, tendered, method: d.method, paidAt: new Date().toISOString(), totals: r.totals } };
  } catch (e) {
    if (e instanceof OrderError) return fail(e.issues.join(" "));
    throw e;
  }
}

export async function voidOrderAction(input: { orderId: number; reason: string }): Promise<ActionResult> {
  const user = await requireArea("pos");
  if (user.role === "cashier") return fail("Only a manager can void an order.");
  const p = z.object({ orderId: z.number().int().positive(), reason: z.string().trim().min(3, "Give a reason for the void.").max(200) }).safeParse(input);
  if (!p.success) return fail(zodMsg(p.error));
  const [o] = await db().select({ branchId: schema.orders.branchId, number: schema.orders.number, channel: schema.orders.channel }).from(schema.orders).where(eq(schema.orders.id, p.data.orderId));
  if (!o || !(await authorizeBranch(user, o.branchId))) return fail("Order not found.");
  try {
    await voidOrder(p.data.orderId, p.data.reason, user.id);
  } catch (e) {
    if (e instanceof OrderError) return fail(e.issues.join(" "));
    throw e;
  }
  await audit(user.id, "order.void", "order", p.data.orderId, { number: o.number, reason: p.data.reason });
  revalidatePath("/admin/pos");
  revalidatePath("/admin/kitchen");
  return { ok: true };
}

export async function closeShiftAction(input: { shiftId: number; counted: string }): Promise<ActionResult<{ expected: number; counted: number }>> {
  const user = await requireArea("pos");
  const p = z.object({ shiftId: z.number().int().positive(), counted: pesoField }).safeParse(input);
  if (!p.success) return fail(zodMsg(p.error));
  const [s] = await db()
    .select()
    .from(schema.shifts)
    .where(and(eq(schema.shifts.id, p.data.shiftId), eq(schema.shifts.status, "open")));
  if (!s || !(await authorizeBranch(user, s.branchId))) return fail("That shift isn't open.");
  const { expected } = await shiftCash(s.id, s.openingFloat);
  const updated = await db()
    .update(schema.shifts)
    .set({ status: "closed", expectedCash: expected, countedCash: p.data.counted, closedAt: new Date() })
    .where(and(eq(schema.shifts.id, s.id), eq(schema.shifts.status, "open")))
    .returning({ id: schema.shifts.id });
  if (updated.length === 0) return fail("That shift was already closed.");
  await audit(user.id, "shift.close", "shift", s.id, { expected, counted: p.data.counted, difference: p.data.counted - expected });
  revalidatePath("/admin/pos");
  return { ok: true, data: { expected, counted: p.data.counted } };
}
