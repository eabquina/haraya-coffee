import "server-only";
import { sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { isBranchBound } from "@/lib/rbac";
import { manilaDateKey } from "@/lib/domain/money";
import { getBranchByCode, listBranches } from "@/lib/server/menu";
import type { SessionUser } from "@/lib/auth";

/* ───────────── scope & range ───────────── */

export type Scope = {
  /** null = every branch. */
  branchId: number | null;
  branchCode: string | null;
  branchName: string;
  /** Branch-bound users cannot change branch. */
  locked: boolean;
  branches: { id: number; code: string; name: string }[];
};

export async function resolveScope(user: SessionUser, branchParam?: string | null): Promise<Scope> {
  const all = await listBranches();
  const branches = all.map((b) => ({ id: b.id, code: b.code, name: b.name }));
  if (isBranchBound(user.role)) {
    const own = all.find((b) => b.id === user.branchId);
    // A branch-bound user without a branch sees nothing (id -1 matches no rows).
    return { branchId: own?.id ?? -1, branchCode: own?.code ?? null, branchName: own?.name ?? "No branch assigned", locked: true, branches: own ? [branches.find((b) => b.id === own.id)!] : [] };
  }
  const picked = branchParam ? await getBranchByCode(branchParam) : null;
  return { branchId: picked?.id ?? null, branchCode: picked?.code ?? null, branchName: picked?.name ?? "All branches", locked: false, branches };
}

export type Range = { from: string; to: string };

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
function validDate(s: string | undefined | null): s is string {
  return !!s && DATE_RE.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) && new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s;
}
export function addDays(key: string, n: number): string {
  return new Date(Date.parse(`${key}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
}
export function manilaToday(): string {
  return manilaDateKey(new Date());
}

/** Defaults to the last 30 Manila days; clamps to 366 days. */
export function resolveRange(from?: string | null, to?: string | null): Range {
  const today = manilaToday();
  let t = validDate(to) ? to : today;
  let f = validDate(from) ? from : addDays(t, -29);
  if (f > t) [f, t] = [t, f];
  if (addDays(f, 366) < t) f = addDays(t, -365);
  return { from: f, to: t };
}

const MNL = sql.raw("'Asia/Manila'");
const COUNTED = sql`o.status not in ('open', 'voided')`;
const branchIs = (s: Scope | { branchId: number | null }): SQL => (s.branchId === null ? sql`true` : sql`o.branch_id = ${s.branchId}`);
const inRange = (r: Range): SQL =>
  sql`o.placed_at >= (${r.from}::date)::timestamp at time zone ${MNL} and o.placed_at < ((${r.to}::date + 1))::timestamp at time zone ${MNL}`;
const manilaDay = sql`(o.placed_at at time zone ${MNL})::date`;

async function rows<T>(q: SQL): Promise<T[]> {
  const res = await db().execute(q);
  return Array.from(res as unknown as T[]);
}
const n = (v: unknown) => Number(v ?? 0);

/* ───────────── report queries ───────────── */

export type SalesDay = { day: string; orders: number; gross: number; discounts: number; vat: number; net: number; total: number };
/** gross = subtotal + delivery fee; net = total less VAT; total = amount collected. */
export async function salesByDay(s: Scope, r: Range): Promise<SalesDay[]> {
  const res = await rows<Record<string, unknown>>(sql`
    select ${manilaDay}::text as day, count(*) as orders,
      sum(o.subtotal + o.delivery_fee) as gross, sum(o.discount_total) as discounts,
      sum(o.vat) as vat, sum(o.total - o.vat) as net, sum(o.total) as total
    from orders o where ${COUNTED} and ${branchIs(s)} and ${inRange(r)}
    group by 1 order by 1`);
  return res.map((x) => ({ day: String(x.day), orders: n(x.orders), gross: n(x.gross), discounts: n(x.discounts), vat: n(x.vat), net: n(x.net), total: n(x.total) }));
}

export type ProductRow = { name: string; qty: number; sales: number; share: number };
export async function productMix(s: Scope, r: Range, limit = 500): Promise<ProductRow[]> {
  const res = await rows<Record<string, unknown>>(sql`
    select l.product_name as name, sum(l.qty) as qty, sum(l.line_total) as sales
    from order_lines l join orders o on o.id = l.order_id
    where ${COUNTED} and ${branchIs(s)} and ${inRange(r)}
    group by l.product_name order by sales desc limit ${limit}`);
  const total = res.reduce((a, x) => a + n(x.sales), 0);
  return res.map((x) => ({ name: String(x.name), qty: n(x.qty), sales: n(x.sales), share: total ? n(x.sales) / total : 0 }));
}

export type PaymentRow = { method: string; count: number; amount: number };
export async function paymentMethods(s: Scope, r: Range): Promise<PaymentRow[]> {
  const res = await rows<Record<string, unknown>>(sql`
    select p.method, count(*) as count, sum(p.amount) as amount
    from payments p join orders o on o.id = p.order_id
    where ${COUNTED} and ${branchIs(s)} and ${inRange(r)}
    group by p.method order by amount desc`);
  return res.map((x) => ({ method: String(x.method), count: n(x.count), amount: n(x.amount) }));
}

export type DiscountSummary = { kind: string; count: number; amount: number };
export type DiscountRow = { orderNumber: string; branch: string; placedAt: string; kind: string; idLast4: string; amount: number };
export async function discounts(s: Scope, r: Range, recentLimit = 25) {
  const [summary, recent] = await Promise.all([
    rows<Record<string, unknown>>(sql`
      select d.kind, count(*) as count, sum(d.amount) as amount
      from order_discounts d join orders o on o.id = d.order_id
      where ${COUNTED} and ${branchIs(s)} and ${inRange(r)} group by d.kind order by d.kind`),
    rows<Record<string, unknown>>(sql`
      select o.number, b.code as branch, to_char(o.placed_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as placed_at, d.kind, d.id_last4, d.amount
      from order_discounts d join orders o on o.id = d.order_id join branches b on b.id = o.branch_id
      where ${COUNTED} and ${branchIs(s)} and ${inRange(r)} order by o.placed_at desc limit ${recentLimit}`),
  ]);
  return {
    summary: summary.map((x): DiscountSummary => ({ kind: String(x.kind), count: n(x.count), amount: n(x.amount) })),
    recent: recent.map((x): DiscountRow => ({ orderNumber: String(x.number), branch: String(x.branch), placedAt: String(x.placed_at), kind: String(x.kind), idLast4: String(x.id_last4), amount: n(x.amount) })),
  };
}

export type HourCell = { dow: number; hour: number; orders: number; net: number };
/** dow 0 = Sunday … 6 = Saturday in Manila time. */
export async function hourlyHeat(s: Scope, r: Range): Promise<HourCell[]> {
  const res = await rows<Record<string, unknown>>(sql`
    select extract(dow from o.placed_at at time zone ${MNL})::int as dow, extract(hour from o.placed_at at time zone ${MNL})::int as hour,
      count(*) as orders, sum(o.total - o.vat) as net
    from orders o where ${COUNTED} and ${branchIs(s)} and ${inRange(r)} group by 1, 2 order by 1, 2`);
  return res.map((x) => ({ dow: n(x.dow), hour: n(x.hour), orders: n(x.orders), net: n(x.net) }));
}

export type VoidRow = { number: string; branch: string; placedAt: string; voidedAt: string | null; by: string; reason: string; total: number };
export async function voids(s: Scope, r: Range, limit = 500): Promise<VoidRow[]> {
  const res = await rows<Record<string, unknown>>(sql`
    select o.number, b.code as branch, to_char(o.placed_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as placed_at, to_char(o.voided_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as voided_at,
      coalesce(u.name, 'Unknown') as by, coalesce(o.void_reason, '') as reason, o.total
    from orders o join branches b on b.id = o.branch_id left join users u on u.id = o.cashier_id
    where o.status = 'voided' and ${branchIs(s)} and ${inRange(r)} order by o.placed_at desc limit ${limit}`);
  return res.map((x) => ({ number: String(x.number), branch: String(x.branch), placedAt: String(x.placed_at), voidedAt: x.voided_at ? String(x.voided_at) : null, by: String(x.by), reason: String(x.reason), total: n(x.total) }));
}

export type OrderExportRow = {
  number: string; branch: string; placedAt: string; channel: string; fulfillment: string; status: string;
  subtotal: number; discount: number; vat: number; deliveryFee: number; total: number; cashier: string; payments: string;
};
export async function ordersForExport(s: Scope, r: Range, limit = 50_000): Promise<OrderExportRow[]> {
  const res = await rows<Record<string, unknown>>(sql`
    select o.number, b.code as branch, to_char(o.placed_at at time zone ${MNL}, 'YYYY-MM-DD HH24:MI') as placed_at,
      o.channel, o.fulfillment, o.status, o.subtotal, o.discount_total, o.vat, o.delivery_fee, o.total,
      coalesce(u.name, '') as cashier,
      coalesce((select string_agg(distinct p.method, '+') from payments p where p.order_id = o.id), '') as payments
    from orders o join branches b on b.id = o.branch_id left join users u on u.id = o.cashier_id
    where ${branchIs(s)} and ${inRange(r)} order by o.placed_at limit ${limit}`);
  return res.map((x) => ({
    number: String(x.number), branch: String(x.branch), placedAt: String(x.placed_at), channel: String(x.channel), fulfillment: String(x.fulfillment), status: String(x.status),
    subtotal: n(x.subtotal), discount: n(x.discount_total), vat: n(x.vat), deliveryFee: n(x.delivery_fee), total: n(x.total), cashier: String(x.cashier), payments: String(x.payments),
  }));
}

export type InventoryExportRow = { branch: string; sku: string; item: string; category: string; unit: string; qty: number; reorderPoint: number; status: string; value: number };
export async function inventoryForExport(s: Scope): Promise<InventoryExportRow[]> {
  const where = s.branchId === null ? sql`true` : sql`l.branch_id = ${s.branchId}`;
  const res = await rows<Record<string, unknown>>(sql`
    select b.code as branch, i.sku, i.name as item, i.category, i.unit, l.qty, i.reorder_point,
      case when l.qty < 0 then 'negative' when l.qty <= i.reorder_point then 'low' else 'ok' end as status,
      round(l.qty * i.cost_per_unit) as value
    from inventory_levels l join inventory_items i on i.id = l.item_id join branches b on b.id = l.branch_id
    where ${where} order by b.id, i.category, i.name`);
  return res.map((x) => ({ branch: String(x.branch), sku: String(x.sku), item: String(x.item), category: String(x.category), unit: String(x.unit), qty: n(x.qty), reorderPoint: n(x.reorder_point), status: String(x.status), value: n(x.value) }));
}

/* ───────────── dashboard ───────────── */

export type DashboardData = Awaited<ReturnType<typeof dashboard>>;

export async function dashboard(s: Scope) {
  const today = manilaToday();
  const lastWeek = addDays(today, -7);
  const start30 = addDays(today, -29);
  const r30: Range = { from: start30, to: today };
  const rToday: Range = { from: today, to: today };
  const invWhere = s.branchId === null ? sql`true` : sql`l.branch_id = ${s.branchId}`;
  const cateringBranch = s.branchId === null ? sql`true` : sql`c.branch_id = ${s.branchId}`;
  const horizon = addDays(today, 14);

  const [pair, itemsPair, daily, byBranch, top, hours, low, catering] = await Promise.all([
    rows<Record<string, unknown>>(sql`
      select ${manilaDay}::text as day, count(*) as orders, sum(o.total - o.vat) as net
      from orders o where ${COUNTED} and ${branchIs(s)} and ${inRange({ from: lastWeek, to: today })}
        and ${manilaDay} in (${today}::date, ${lastWeek}::date) group by 1`),
    rows<Record<string, unknown>>(sql`
      select ${manilaDay}::text as day, sum(l.qty) as items
      from order_lines l join orders o on o.id = l.order_id
      where ${COUNTED} and ${branchIs(s)} and ${inRange({ from: lastWeek, to: today })}
        and ${manilaDay} in (${today}::date, ${lastWeek}::date) group by 1`),
    salesByDay(s, r30),
    s.branchId === null
      ? rows<Record<string, unknown>>(sql`
          select b.code, b.name, sum(o.total - o.vat) as net, count(*) as orders
          from orders o join branches b on b.id = o.branch_id
          where ${COUNTED} and ${inRange(r30)} group by b.code, b.name order by net desc`)
      : Promise.resolve([]),
    rows<Record<string, unknown>>(sql`
      select l.product_name as name, sum(l.qty) as qty, sum(l.line_total) as sales
      from order_lines l join orders o on o.id = l.order_id
      where ${COUNTED} and ${branchIs(s)} and ${inRange(r30)}
      group by l.product_name order by qty desc limit 8`),
    rows<Record<string, unknown>>(sql`
      select extract(hour from o.placed_at at time zone ${MNL})::int as hour, count(*) as orders, sum(o.total - o.vat) as net
      from orders o where ${COUNTED} and ${branchIs(s)} and ${inRange(rToday)} group by 1 order by 1`),
    rows<Record<string, unknown>>(sql`
      select count(*) as c from inventory_levels l join inventory_items i on i.id = l.item_id
      where ${invWhere} and l.qty <= i.reorder_point`),
    rows<Record<string, unknown>>(sql`
      select c.number as ref, a.name as account, c.event_date::text as event_date, c.headcount, b.code as branch, c.status
      from catering_orders c join accounts a on a.id = c.account_id join branches b on b.id = c.branch_id
      where ${cateringBranch} and c.status in ('confirmed', 'in_prep')
        and c.event_date between ${today}::date and ${horizon}::date
      union all
      select o.reference, a.name, o.event_date::text, o.headcount, '', o.stage
      from opportunities o join accounts a on a.id = o.account_id
      where ${s.branchId === null ? sql`true` : sql`false`} and o.stage in ('qualified', 'proposal', 'negotiation')
        and o.event_date between ${today}::date and ${horizon}::date
      order by event_date, ref limit 8`),
  ]);

  const pick = (list: Record<string, unknown>[], day: string) => list.find((x) => String(x.day) === day);
  const t = pick(pair, today), w = pick(pair, lastWeek);
  const ti = n(pick(itemsPair, today)?.items), wi = n(pick(itemsPair, lastWeek)?.items);
  const mk = (net: number, orders: number, items: number) => ({ net, orders, items, avg: orders ? Math.round(net / orders) : 0 });

  // Fill gaps so the line chart has one point per day.
  const byDay = new Map(daily.map((d) => [d.day, d]));
  const series = Array.from({ length: 30 }, (_, i) => {
    const day = addDays(start30, i);
    const d = byDay.get(day);
    return { day, net: d?.net ?? 0, orders: d?.orders ?? 0 };
  });

  const hourMap = new Map(hours.map((h) => [n(h.hour), h]));
  const hourSeries = Array.from({ length: 24 }, (_, h) => ({ hour: h, orders: n(hourMap.get(h)?.orders), net: n(hourMap.get(h)?.net) })).filter((h, _i, all) => {
    const first = all.findIndex((x) => x.orders > 0);
    const last = all.map((x) => x.orders > 0).lastIndexOf(true);
    return first === -1 ? h.hour >= 7 && h.hour <= 20 : h.hour >= Math.min(first, 7) && h.hour <= Math.max(last, 20);
  });

  return {
    today,
    now: mk(n(t?.net), n(t?.orders), ti),
    lastWeek: mk(n(w?.net), n(w?.orders), wi),
    series,
    byBranch: byBranch.map((b) => ({ code: String(b.code), name: String(b.name), net: n(b.net), orders: n(b.orders) })),
    top: top.map((p) => ({ name: String(p.name), qty: n(p.qty), sales: n(p.sales) })),
    hours: hourSeries,
    lowStock: n(low[0]?.c),
    catering: catering.map((c) => ({ ref: String(c.ref), account: String(c.account), eventDate: String(c.event_date), headcount: c.headcount === null ? null : n(c.headcount), branch: String(c.branch), status: String(c.status) })),
  };
}
