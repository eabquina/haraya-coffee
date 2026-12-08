import { audit, checkArea } from "@/lib/auth";
import { pesos, toCsv, type CsvCell } from "@/lib/csv";
import {
  discounts, hourlyHeat, inventoryForExport, ordersForExport, paymentMethods, productMix, resolveRange, resolveScope, salesByDay, voids,
  manilaToday, type Range, type Scope,
} from "@/lib/server/reports";

export const dynamic = "force-dynamic";

const DOW = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

type Built = { header: string[]; rows: CsvCell[][] };
type Builder = (scope: Scope, range: Range) => Promise<Built>;

const BUILDERS: Record<string, { area: "reports" | "inventory"; build: Builder }> = {
  sales: {
    area: "reports",
    build: async (s, r) => ({
      header: ["date", "orders", "gross_php", "discounts_php", "vat_php", "net_sales_php", "collected_php"],
      rows: (await salesByDay(s, r)).map((d) => [d.day, d.orders, pesos(d.gross), pesos(d.discounts), pesos(d.vat), pesos(d.net), pesos(d.total)]),
    }),
  },
  products: {
    area: "reports",
    build: async (s, r) => ({
      header: ["product", "qty", "sales_php", "share_pct"],
      rows: (await productMix(s, r, 5000)).map((p) => [p.name, p.qty, pesos(p.sales), (p.share * 100).toFixed(2)]),
    }),
  },
  payments: {
    area: "reports",
    build: async (s, r) => ({
      header: ["method", "payments", "amount_php"],
      rows: (await paymentMethods(s, r)).map((p) => [p.method, p.count, pesos(p.amount)]),
    }),
  },
  discounts: {
    area: "reports",
    build: async (s, r) => ({
      header: ["order", "branch", "placed_at_utc", "type", "id_last4", "discount_php"],
      rows: (await discounts(s, r, 50_000)).recent.map((d) => [d.orderNumber, d.branch, d.placedAt, d.kind, `****${d.idLast4}`, pesos(d.amount)]),
    }),
  },
  hourly: {
    area: "reports",
    build: async (s, r) => ({
      header: ["weekday", "hour_manila", "orders", "net_sales_php"],
      rows: (await hourlyHeat(s, r)).map((c) => [DOW[c.dow], c.hour, c.orders, pesos(c.net)]),
    }),
  },
  voids: {
    area: "reports",
    build: async (s, r) => ({
      header: ["order", "branch", "placed_at_utc", "voided_at_utc", "rung_by", "reason", "total_php"],
      rows: (await voids(s, r, 50_000)).map((v) => [v.number, v.branch, v.placedAt, v.voidedAt, v.by, v.reason, pesos(v.total)]),
    }),
  },
  orders: {
    area: "reports",
    build: async (s, r) => ({
      header: ["order", "branch", "placed_at_manila", "channel", "fulfillment", "status", "subtotal_php", "discount_php", "vat_php", "delivery_fee_php", "total_php", "cashier", "payment_methods"],
      rows: (await ordersForExport(s, r)).map((o) => [o.number, o.branch, o.placedAt, o.channel, o.fulfillment, o.status, pesos(o.subtotal), pesos(o.discount), pesos(o.vat), pesos(o.deliveryFee), pesos(o.total), o.cashier, o.payments]),
    }),
  },
  inventory: {
    area: "inventory",
    build: async (s) => ({
      header: ["branch", "sku", "item", "category", "unit", "on_hand", "reorder_point", "status", "stock_value_php"],
      rows: (await inventoryForExport(s)).map((i) => [i.branch, i.sku, i.item, i.category, i.unit, i.qty, i.reorderPoint, i.status, pesos(i.value)]),
    }),
  },
};

export async function GET(req: Request, { params }: { params: Promise<{ report: string }> }) {
  const { report } = await params;
  const def = Object.hasOwn(BUILDERS, report) ? BUILDERS[report] : null;
  // Check the session first so unauthenticated callers get 401 even for unknown reports.
  const r = await checkArea(def?.area ?? "reports");
  if ("status" in r) return Response.json({ error: r.status === 401 ? "Sign in required" : "Your role cannot export this report" }, { status: r.status });
  if (!def) return Response.json({ error: "Unknown report" }, { status: 404 });

  const url = new URL(req.url);
  const scope = await resolveScope(r.user, url.searchParams.get("branch"));
  const range = resolveRange(url.searchParams.get("from"), url.searchParams.get("to"));
  const { header, rows } = await def.build(scope, range);
  await audit(r.user.id, "export.csv", "report", report, { branch: scope.branchCode ?? "all", from: range.from, to: range.to, rows: rows.length });

  return new Response("﻿" + toCsv(header, rows), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="haraya-${report}-${manilaToday()}.csv"`,
      "cache-control": "no-store",
    },
  });
}
