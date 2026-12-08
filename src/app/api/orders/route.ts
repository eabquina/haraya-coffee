import { isDbConfigured } from "@/db";
import { OrderError } from "@/lib/server/orders";
import { onlineOrderSchema, placeOnlineOrder } from "@/lib/server/online-orders";

export async function POST(req: Request) {
  if (!isDbConfigured()) return Response.json({ error: "Online ordering opens once the database is connected." }, { status: 503 });
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return Response.json({ error: "Send the order as JSON." }, { status: 400 });
  }
  const parsed = onlineOrderSchema.safeParse(json);
  if (!parsed.success) {
    return Response.json({ error: "Some order details are missing or invalid.", issues: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`) }, { status: 400 });
  }
  try {
    const order = await placeOnlineOrder(parsed.data);
    return Response.json({ number: order.number, total: order.total, status: "paid", url: `/order/${order.number}` }, { status: 201 });
  } catch (e) {
    if (e instanceof OrderError) return Response.json({ error: e.issues.join(" "), issues: e.issues }, { status: 422 });
    console.error("[orders] failed", (e as Error).message);
    return Response.json({ error: "We couldn't place that order. Please try again." }, { status: 500 });
  }
}
