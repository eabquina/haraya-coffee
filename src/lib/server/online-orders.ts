import "server-only";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { getBranchByCode } from "@/lib/server/menu";
import { lineInputSchema, OrderError, placeOrder } from "@/lib/server/orders";
import { DELIVERY_FEE, validateOnlineOrder } from "@/lib/domain/online-order";

/** Body for POST /api/orders. Unknown fields (prices, totals) are stripped and never read. */
export const onlineOrderSchema = z.discriminatedUnion("fulfillment", [
  z.object({
    fulfillment: z.literal("pickup"),
    branchCode: z.string().trim().min(2).max(8),
    pickupAt: z.iso.datetime({ offset: true }),
    customer: z.object({ name: z.string().trim().min(2).max(80), phone: z.string().trim().min(7).max(20), email: z.email().max(120).optional().or(z.literal("")) }),
    notes: z.string().trim().max(280).optional(),
    lines: z.array(lineInputSchema).min(1).max(30),
    payment: z.object({ method: z.literal("online_demo") }),
  }),
  z.object({
    fulfillment: z.literal("delivery"),
    branchCode: z.string().trim().min(2).max(8),
    delivery: z.object({ address: z.string().trim().min(8).max(200), city: z.string().trim().min(2).max(60) }),
    customer: z.object({ name: z.string().trim().min(2).max(80), phone: z.string().trim().min(7).max(20), email: z.email().max(120).optional().or(z.literal("")) }),
    notes: z.string().trim().max(280).optional(),
    lines: z.array(lineInputSchema).min(1).max(30),
    payment: z.object({ method: z.literal("online_demo") }),
  }),
]);
export type OnlineOrderBody = z.infer<typeof onlineOrderSchema>;

export async function placeOnlineOrder(body: OnlineOrderBody, now = new Date()) {
  const branch = await getBranchByCode(body.branchCode);
  if (!branch || branch.kind === "commissary") throw new OrderError(["Pick one of our cafés."]);
  const check =
    body.fulfillment === "pickup"
      ? { fulfillment: "pickup" as const, pickupAt: new Date(body.pickupAt) }
      : { fulfillment: "delivery" as const, deliveryCity: body.delivery.city };
  return placeOrder({
    branch: { id: branch.id, code: branch.code },
    channel: "online",
    fulfillment: body.fulfillment,
    lines: body.lines,
    customer: { name: body.customer.name, phone: body.customer.phone, email: body.customer.email || null },
    deliveryAddress: body.fulfillment === "delivery" ? `${body.delivery.address}, ${body.delivery.city}` : null,
    pickupAt: body.fulfillment === "pickup" ? new Date(body.pickupAt) : null,
    notes: body.notes || null,
    deliveryFee: body.fulfillment === "delivery" ? DELIVERY_FEE : 0,
    payment: { method: "online_demo" },
    check: (subtotal) => validateOnlineOrder(branch, check, subtotal, now).errors,
  });
}

/** Public tracking view: no phone, email or address — only what the customer needs to see. */
export async function getPublicOrder(number: string) {
  const d = db();
  const [o] = await d
    .select({
      id: schema.orders.id,
      number: schema.orders.number,
      status: schema.orders.status,
      channel: schema.orders.channel,
      fulfillment: schema.orders.fulfillment,
      customerName: schema.orders.customerName,
      pickupAt: schema.orders.pickupAt,
      placedAt: schema.orders.placedAt,
      paidAt: schema.orders.paidAt,
      subtotal: schema.orders.subtotal,
      discountTotal: schema.orders.discountTotal,
      vatable: schema.orders.vatable,
      vat: schema.orders.vat,
      vatExempt: schema.orders.vatExempt,
      deliveryFee: schema.orders.deliveryFee,
      total: schema.orders.total,
      branchName: schema.branches.name,
      branchAddress: schema.branches.address,
      branchPhone: schema.branches.phone,
    })
    .from(schema.orders)
    .innerJoin(schema.branches, eq(schema.orders.branchId, schema.branches.id))
    .where(and(eq(schema.orders.number, number.toUpperCase()), eq(schema.orders.channel, "online")));
  if (!o) return null;
  const lines = await d
    .select({ name: schema.orderLines.productName, variant: schema.orderLines.variantName, modifiers: schema.orderLines.modifiers, qty: schema.orderLines.qty, lineTotal: schema.orderLines.lineTotal })
    .from(schema.orderLines)
    .where(eq(schema.orderLines.orderId, o.id));
  const [payment] = await d.select({ method: schema.payments.method }).from(schema.payments).where(eq(schema.payments.orderId, o.id));
  const { id: _id, customerName, ...rest } = o;
  void _id;
  return { ...rest, firstName: (customerName ?? "").split(" ")[0] || "there", lines, paymentMethod: payment?.method ?? null };
}
export type PublicOrder = NonNullable<Awaited<ReturnType<typeof getPublicOrder>>>;
