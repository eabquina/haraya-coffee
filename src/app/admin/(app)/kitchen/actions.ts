"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { audit, requireArea } from "@/lib/auth";
import { authorizeBranch, NEXT_STATUS } from "@/lib/server/pos";

export async function advanceOrderAction(input: { orderId: number; from: string }): Promise<{ ok: true; status: string } | { ok: false; error: string }> {
  const user = await requireArea("kitchen");
  const p = z.object({ orderId: z.number().int().positive(), from: z.enum(["paid", "preparing", "ready"]) }).safeParse(input);
  if (!p.success) return { ok: false, error: "Invalid request." };
  const [o] = await db().select({ branchId: schema.orders.branchId, number: schema.orders.number }).from(schema.orders).where(eq(schema.orders.id, p.data.orderId));
  if (!o || !(await authorizeBranch(user, o.branchId))) return { ok: false, error: "Order not found." };
  const next = NEXT_STATUS[p.data.from];
  const res = await db()
    .update(schema.orders)
    .set({ status: next })
    .where(and(eq(schema.orders.id, p.data.orderId), eq(schema.orders.status, p.data.from)))
    .returning({ id: schema.orders.id });
  if (res.length === 0) return { ok: false, error: `${o.number} already moved on. Refreshing.` };
  await audit(user.id, "order.status", "order", p.data.orderId, { number: o.number, from: p.data.from, to: next });
  revalidatePath("/admin/kitchen");
  return { ok: true, status: next };
}
