import { isDbConfigured } from "@/db";
import { getPublicOrder } from "@/lib/server/online-orders";

export async function GET(_req: Request, { params }: { params: Promise<{ number: string }> }) {
  if (!isDbConfigured()) return Response.json({ error: "Not available yet." }, { status: 503 });
  const { number } = await params;
  const order = await getPublicOrder(number);
  if (!order) return Response.json({ error: "Order not found." }, { status: 404 });
  return Response.json({ number: order.number, status: order.status, total: order.total, pickupAt: order.pickupAt });
}
