import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { sql } from "drizzle-orm";
import type { PgTable } from "drizzle-orm/pg-core";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import * as s from "./schema";
import {
  ACCOUNT_NAMES,
  BRANCHES,
  CASHIERS,
  CATEGORIES,
  EVENT_NAMES,
  FIRST_NAMES,
  INVENTORY,
  LAST_NAMES,
  MODIFIER_GROUPS,
  PACKAGES,
  PRODUCTS,
  STAFF,
  SUPPLIERS,
  SUPPLIER_FOR_CATEGORY,
} from "./seed-data";
import { computeOrderTotals } from "@/lib/domain/order-totals";
import { computeQuote, formatQuoteNumber } from "@/lib/domain/quotation";
import { formatOrderNumber } from "@/lib/domain/order-number";
import { expectedCash } from "@/lib/domain/shift";

export const SEED_VERSION = "1";
const DAYS = 60;
const BATCH = 1000;

/** mulberry32: small, fast, deterministic PRNG. */
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Tx = PostgresJsDatabase<typeof s>;

async function insertAll<T extends PgTable>(tx: Tx, table: T, rows: T["$inferInsert"][]) {
  for (let i = 0; i < rows.length; i += BATCH) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await tx.insert(table).values(rows.slice(i, i + BATCH) as any);
  }
}

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

export async function runSeed(db: Tx) {
  const rand = mulberry32(20160608);
  const pick = <T,>(arr: readonly T[]) => arr[Math.floor(rand() * arr.length)];
  const between = (lo: number, hi: number) => lo + Math.floor(rand() * (hi - lo + 1));
  const chance = (p: number) => rand() < p;
  const gauss = () => {
    let u = 0;
    let v = 0;
    while (u === 0) u = rand();
    while (v === 0) v = rand();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };

  const now = new Date();
  // Manila midnight today, as a UTC instant
  const manilaNow = new Date(now.getTime() + 8 * 3600_000);
  const todayMidnightUtc = Date.UTC(manilaNow.getUTCFullYear(), manilaNow.getUTCMonth(), manilaNow.getUTCDate()) - 8 * 3600_000;
  const dayStart = (daysAgo: number) => todayMidnightUtc - daysAgo * 86_400_000;
  const at = (daysAgo: number, minuteOfDay: number) => new Date(dayStart(daysAgo) + minuteOfDay * 60_000);
  const dateStr = (daysFromToday: number) => new Date(dayStart(-daysFromToday) + 8 * 3600_000).toISOString().slice(0, 10);
  const year = manilaNow.getUTCFullYear();

  const stats: Record<string, number> = {};

  await db.transaction(async (tx) => {
    /* ── Org ── */
    const branchRows = BRANCHES.map((b, i) => ({ id: i + 1, ...b, createdAt: at(DAYS + 400, 0) }));
    await insertAll(tx, s.branches, branchRows);
    const branchId = Object.fromEntries(branchRows.map((b) => [b.code, b.id])) as Record<string, number>;
    const cafes = branchRows.filter((b) => b.kind !== "commissary");

    const users: (typeof s.users.$inferInsert)[] = [];
    let uid = 0;
    const hash = (secretSeed: string) => bcrypt.hashSync(secretSeed, 10);
    // Random, unrecorded passwords: staff sign in through the demo panel or an owner-set password.
    for (const st of STAFF) {
      users.push({ id: ++uid, name: st.name, email: st.email, role: st.role, branchId: st.branch ? branchId[st.branch] : null, passwordHash: hash(crypto.randomBytes(24).toString("hex")) });
    }
    const cashierIds: Record<string, number[]> = { MKT: [4] };
    const randomHash = hash(crypto.randomBytes(24).toString("hex"));
    for (const [code, names] of Object.entries(CASHIERS)) {
      for (const name of names) {
        const email = `${name.toLowerCase().replace(/[^a-z ]/g, "").replace(/ /g, ".")}@haraya.example`;
        users.push({ id: ++uid, name, email, role: "cashier", branchId: branchId[code], passwordHash: randomHash });
        (cashierIds[code] ??= []).push(uid);
      }
    }
    await insertAll(tx, s.users, users);
    const OWNER = 1, HQOPS = 2, MANAGER = 3, SALES = 5;

    /* ── Menu ── */
    await insertAll(tx, s.categories, CATEGORIES.map((c, i) => ({ id: i + 1, ...c, sort: i })));
    const catId = Object.fromEntries(CATEGORIES.map((c, i) => [c.slug, i + 1]));
    const catKind = Object.fromEntries(CATEGORIES.map((c) => [c.slug, c.kind]));

    const invRows = INVENTORY.map(([sku, name, unit, category, cost, reorder], i) => ({ id: i + 1, sku, name, unit, category, costPerUnit: cost, reorderPoint: reorder }));
    await insertAll(tx, s.inventoryItems, invRows);
    const itemId = Object.fromEntries(invRows.map((r) => [r.sku, r.id])) as Record<string, number>;

    const groupRows: (typeof s.modifierGroups.$inferInsert)[] = [];
    const modRows: (typeof s.modifiers.$inferInsert)[] = [];
    const groupMods: Record<string, { id: number; name: string; priceDelta: number; item: number | null; qty: number | null }[]> = {};
    let mid = 0;
    MODIFIER_GROUPS.forEach((g, gi) => {
      groupRows.push({ id: gi + 1, name: g.name, minSelect: g.min, maxSelect: g.max });
      groupMods[g.key] = [];
      g.options.forEach(([name, delta, sku, q], oi) => {
        const row = { id: ++mid, groupId: gi + 1, name, priceDelta: delta * 100, inventoryItemId: sku ? itemId[sku] : null, inventoryQty: q, sort: oi };
        modRows.push(row);
        groupMods[g.key].push({ id: row.id, name, priceDelta: row.priceDelta, item: row.inventoryItemId, qty: q });
      });
    });
    await insertAll(tx, s.modifierGroups, groupRows);
    await insertAll(tx, s.modifiers, modRows);
    const groupId = Object.fromEntries(MODIFIER_GROUPS.map((g, i) => [g.key, i + 1]));

    type Variant = { id: number; name: string; delta: number };
    type Prod = { id: number; slug: string; name: string; price: number; kind: string; cat: string; weight: number; variants: Variant[]; groups: string[] };
    const prods: Prod[] = [];
    const productRows: (typeof s.products.$inferInsert)[] = [];
    const variantRows: (typeof s.productVariants.$inferInsert)[] = [];
    const recipeRows: (typeof s.recipes.$inferInsert)[] = [];
    const pmgRows: (typeof s.productModifierGroups.$inferInsert)[] = [];
    const recipeIndex = new Map<string, { item: number; qty: number }[]>(); // `${productId}:${variantId}`
    let vid = 0;
    let rid = 0;
    PRODUCTS.forEach((p, i) => {
      const id = i + 1;
      productRows.push({ id, categoryId: catId[p.cat], slug: p.slug, name: p.name, description: p.desc, basePrice: p.price * 100, art: { shape: p.art[0], base: p.art[1], accent: p.art[2], pattern: p.art[3] ?? "none", garnish: p.art[4] ?? "none" }, sort: i });
      let variants: [string, number, [string, number][]?][];
      if (p.single) variants = [[p.single, 0]];
      else if (p.variants) variants = p.variants;
      else if (p.temp === "iced") variants = [["Regular 16oz", 0, [["ICED-16", 1], ["LID", 1]]], ["Large 22oz", 30, [["ICED-22", 1], ["LID", 1]]]];
      else variants = [["Regular 12oz", 0, [["CUP-12", 1], ["LID", 1]]], ["Large 16oz", 30, [["CUP-16", 1], ["LID", 1]]]];
      const vs: Variant[] = [];
      variants.forEach(([name, delta, vRecipe], vi) => {
        const v = { id: ++vid, name, delta: delta * 100 };
        vs.push(v);
        variantRows.push({ id: v.id, productId: id, name, sku: `${p.slug}-${name}`.toUpperCase().replace(/[^A-Z0-9]+/g, "-"), priceDelta: v.delta, sort: vi });
        const rows = [...p.recipe.map(([sku, q]) => ({ item: itemId[sku], qty: q })), ...(vRecipe ?? []).map(([sku, q]) => ({ item: itemId[sku], qty: q }))];
        recipeIndex.set(`${id}:${v.id}`, rows);
        for (const [sku, q] of vRecipe ?? []) recipeRows.push({ id: ++rid, productId: id, variantId: v.id, inventoryItemId: itemId[sku], qty: q });
      });
      for (const [sku, q] of p.recipe) recipeRows.push({ id: ++rid, productId: id, variantId: null, inventoryItemId: itemId[sku], qty: q });
      (p.groups ?? []).forEach((g, gi) => pmgRows.push({ productId: id, groupId: groupId[g], sort: gi }));
      prods.push({ id, slug: p.slug, name: p.name, price: p.price * 100, kind: catKind[p.cat], cat: p.cat, weight: p.weight ?? 1, variants: vs, groups: p.groups ?? [] });
    });
    await insertAll(tx, s.products, productRows);
    await insertAll(tx, s.productVariants, variantRows);
    await insertAll(tx, s.recipes, recipeRows);
    await insertAll(tx, s.productModifierGroups, pmgRows);

    // Branch availability and a few branch prices
    const bpRows: (typeof s.branchProducts.$inferInsert)[] = [];
    const overrides: Record<string, Record<string, number>> = {
      BGC: { "ube-latte": 19500, "iced-ube-latte": 20500 },
      CEB: { "chicken-inasal-bowl": 23500, "pandesal-breakfast-sandwich": 17500 },
    };
    const unavailable: Record<string, string[]> = { CEB: ["bistek-rice-bowl", "benguet-pour-over"], ALB: ["champorado-tuyo"], QC: ["beef-tapa-plate"] };
    for (const b of cafes) {
      for (const p of prods) {
        bpRows.push({ branchId: b.id, productId: p.id, priceOverride: overrides[b.code]?.[p.slug] ?? null, isAvailable: !(unavailable[b.code] ?? []).includes(p.slug) });
      }
    }
    await insertAll(tx, s.branchProducts, bpRows);
    const priceAt = (branchCode: string, p: Prod) => overrides[branchCode]?.[p.slug] ?? p.price;

    /* ── Customers ── */
    const customerRows: (typeof s.customers.$inferInsert)[] = [];
    for (let i = 1; i <= 400; i++) {
      const first = pick(FIRST_NAMES);
      const last = pick(LAST_NAMES);
      customerRows.push({ id: i, name: `${first} ${last}`, email: `${first}.${last.replace(/ /g, "")}${i}@haraya.example`.toLowerCase(), phone: `0917 555 ${String(1000 + i).slice(-4)}`, createdAt: at(DAYS + between(0, 300), 600) });
    }
    await insertAll(tx, s.customers, customerRows);

    /* ── Sales history ── */
    const drinks = prods.filter((p) => p.kind === "drink");
    const foods = prods.filter((p) => p.kind === "food");
    const merch = prods.filter((p) => p.kind === "merch");
    const weighted = (list: Prod[]) => {
      const total = list.reduce((a, p) => a + p.weight, 0);
      return () => {
        let r = rand() * total;
        for (const p of list) if ((r -= p.weight) <= 0) return p;
        return list[list.length - 1];
      };
    };
    const pickDrink = weighted(drinks);
    const pickFood = weighted(foods);
    const pickMerch = weighted(merch);
    const isAvail = (code: string, p: Prod) => !(unavailable[code] ?? []).includes(p.slug);

    const orderRows: (typeof s.orders.$inferInsert)[] = [];
    const lineRows: (typeof s.orderLines.$inferInsert)[] = [];
    const discountRows: (typeof s.orderDiscounts.$inferInsert)[] = [];
    const paymentRows: (typeof s.payments.$inferInsert)[] = [];
    const shiftRows: (typeof s.shifts.$inferInsert)[] = [];
    const counters: Record<number, number> = {};
    const usage = new Map<string, number>(); // `${branch}:${daysAgo}:${item}` → qty used
    let oid = 0, lid = 0, pid = 0, sid = 0, did = 0;

    const sampleMinute = (open: number, close: number) => {
      const r = rand();
      let m: number;
      if (r < 0.33) m = 8 * 60 + gauss() * 50;
      else if (r < 0.66) m = 12 * 60 + 10 + gauss() * 45;
      else if (r < 0.88) m = 15 * 60 + gauss() * 55;
      else m = open + rand() * (close - open);
      return Math.round(Math.min(close - 10, Math.max(open + 2, m)));
    };

    for (let d = DAYS; d >= 1; d--) {
      const weekday = new Date(dayStart(d) + 8 * 3600_000).getUTCDay();
      const weekend = weekday === 0 || weekday === 6;
      for (const b of cafes) {
        const open = toMin(b.opensAt);
        const close = toMin(b.closesAt);
        const mid = Math.round((open + close) / 2);
        const officeArea = b.code === "MKT" || b.code === "BGC" || b.code === "CEB";
        let n = between(70, 140);
        if (weekend) n = Math.max(70, Math.min(140, n + (officeArea ? -18 : 15)));
        // Two shifts, one per cashier
        const [c1, c2] = cashierIds[b.code];
        const shifts = [
          { id: ++sid, userId: c1, open: open - 15, close: mid, cash: [] as { tendered: number; change: number }[] },
          { id: ++sid, userId: c2, open: mid, close: close + 15, cash: [] as { tendered: number; change: number }[] },
        ];
        const minutes = Array.from({ length: n }, () => sampleMinute(open, close)).sort((a, z) => a - z);
        for (const minute of minutes) {
          const id = ++oid;
          const placedAt = at(d, minute);
          const online = chance(0.12);
          const shift = minute < mid ? shifts[0] : shifts[1];
          const nLines = chance(0.55) ? 1 : chance(0.67) ? 2 : chance(0.8) ? 3 : 4;
          const lines: { p: Prod; v: Variant; mods: (typeof groupMods)[string]; qty: number; unit: number }[] = [];
          for (let li = 0; li < nLines; li++) {
            let p = li === 0 || chance(0.6) ? pickDrink() : pickFood();
            if (chance(0.025)) p = pickMerch();
            if (!isAvail(b.code, p)) p = drinks[3];
            const v = p.variants.length > 1 && p.kind === "drink" ? (chance(0.35) ? p.variants[1] : p.variants[0]) : pick(p.variants);
            const mods: (typeof groupMods)[string] = [];
            if (p.groups.includes("milk")) {
              const r = rand();
              mods.push(groupMods.milk[r < 0.6 ? 0 : r < 0.82 ? 1 : r < 0.92 ? 2 : 3]);
            }
            if (p.groups.includes("shot") && chance(0.1)) mods.push(pick(groupMods.shot));
            if (p.groups.includes("syrup") && chance(0.08)) mods.push(pick(groupMods.syrup));
            if (p.groups.includes("addons") && chance(0.15)) mods.push(pick(groupMods.addons));
            if (p.groups.includes("warm") && chance(0.3)) mods.push(groupMods.warm[0]);
            const qty = chance(0.1) ? 2 : 1;
            const unit = priceAt(b.code, p) + v.delta + mods.reduce((a, m) => a + m.priceDelta, 0);
            lines.push({ p, v, mods, qty, unit });
          }
          const lineTotals = lines.map((l) => l.unit * l.qty);
          const subtotal = lineTotals.reduce((a, z) => a + z, 0);
          const delivery = online && subtotal >= 50000 && chance(0.35);
          const statutory = !online && chance(0.068) ? (chance(0.7) ? "senior" : "pwd") : null;
          const eligible = statutory ? Math.min(subtotal, lineTotals[0] + (lineTotals[1] ?? 0)) : 0;
          const t = computeOrderTotals({ lineTotals, deliveryFee: delivery ? 7900 : 0, statutoryEligible: eligible });
          const voided = chance(0.008);
          counters[b.id] = (counters[b.id] ?? 0) + 1;
          const customer = online ? customerRows[between(0, customerRows.length - 1)] : null;
          orderRows.push({
            id,
            number: formatOrderNumber(b.code, counters[b.id]),
            branchId: b.id,
            channel: online ? "online" : "pos",
            fulfillment: online ? (delivery ? "delivery" : "pickup") : chance(0.55) ? "dine_in" : "takeout",
            status: voided ? "voided" : "completed",
            customerId: customer?.id ?? null,
            customerName: customer?.name ?? null,
            customerPhone: customer?.phone ?? null,
            customerEmail: customer?.email ?? null,
            deliveryAddress: delivery ? `${between(1, 200)} ${pick(["Mabini", "Rizal", "Bonifacio", "Luna", "Del Pilar"])} Street, ${b.city}` : null,
            pickupAt: online && !delivery ? new Date(placedAt.getTime() + between(15, 60) * 60_000) : null,
            subtotal: t.subtotal,
            discountTotal: t.discountTotal,
            vatable: t.vatable,
            vat: t.vat,
            vatExempt: t.vatExempt,
            deliveryFee: t.deliveryFee,
            total: t.total,
            shiftId: online ? null : shift.id,
            cashierId: online ? null : shift.userId,
            placedAt,
            paidAt: placedAt,
            voidedAt: voided ? new Date(placedAt.getTime() + 4 * 60_000) : null,
            voidReason: voided ? pick(["Customer changed their mind", "Wrong item punched", "Duplicate order"]) : null,
          });
          for (const l of lines) {
            lineRows.push({ id: ++lid, orderId: id, productId: l.p.id, variantId: l.v.id, productName: l.p.name, variantName: l.v.name, modifiers: l.mods.map((m) => ({ id: m.id, name: m.name, priceDelta: m.priceDelta })), unitPrice: l.unit, qty: l.qty, lineTotal: l.unit * l.qty });
            if (!voided) {
              const rows = recipeIndex.get(`${l.p.id}:${l.v.id}`) ?? [];
              const add = (item: number, q: number) => {
                const k = `${b.id}:${d}:${item}`;
                usage.set(k, (usage.get(k) ?? 0) + q);
              };
              for (const r of rows) add(r.item, r.qty * l.qty);
              for (const m of l.mods) if (m.item && m.qty) add(m.item, m.qty * l.qty);
            }
          }
          if (statutory) {
            discountRows.push({ id: ++did, orderId: id, kind: statutory, holderName: `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`, idLast4: String(between(1000, 9999)), amount: t.discountTotal });
          }
          const method = online ? "online_demo" : chance(0.5) ? "cash" : chance(0.36) ? "card" : "gcash";
          let tendered: number | null = null;
          let change = 0;
          if (method === "cash") {
            const step = t.total > 50000 ? 100000 : t.total > 20000 ? 50000 : 10000;
            tendered = chance(0.3) ? t.total : Math.ceil(t.total / step) * step;
            change = tendered - t.total;
            if (!voided) shift.cash.push({ tendered, change });
          }
          if (!voided) paymentRows.push({ id: ++pid, orderId: id, shiftId: online ? null : shift.id, method, amount: t.total, tendered, change, createdAt: placedAt });
        }
        for (const sh of shifts) {
          const exp = expectedCash(200000, sh.cash);
          const variance = chance(0.15) ? -between(1, 5) * 1000 : chance(0.05) ? between(1, 3) * 500 : 0;
          shiftRows.push({ id: sh.id, branchId: b.id, userId: sh.userId, status: "closed", openingFloat: 200000, expectedCash: exp, countedCash: exp + variance, openedAt: at(d, sh.open), closedAt: at(d, sh.close) });
        }
      }
    }

    // Today: an open shift at MKT for Tala and a few queued online pick-ups for the kitchen display
    const openShiftId = ++sid;
    shiftRows.push({ id: openShiftId, branchId: branchId.MKT, userId: 4, status: "open", openingFloat: 200000, openedAt: new Date(now.getTime() - 40 * 60_000) });
    for (const [code, statusList] of [["MKT", ["paid", "preparing", "ready"]], ["BGC", ["paid", "preparing"]]] as const) {
      const b = branchRows.find((x) => x.code === code)!;
      for (const status of statusList) {
        const id = ++oid;
        const p = drinks[between(0, drinks.length - 1)];
        const v = p.variants[0];
        const mods = p.groups.includes("milk") ? [groupMods.milk[1]] : [];
        const unit = priceAt(code, p) + v.delta + mods.reduce((a, m) => a + m.priceDelta, 0);
        const food = foods[between(0, foods.length - 1)];
        const lines = [
          { p, v, mods, unit, qty: 1 },
          { p: food, v: food.variants[0], mods: [], unit: priceAt(code, food), qty: 1 },
        ];
        const t = computeOrderTotals({ lineTotals: lines.map((l) => l.unit * l.qty) });
        const customer = customerRows[between(0, 399)];
        counters[b.id] = (counters[b.id] ?? 0) + 1;
        const placedAt = new Date(now.getTime() - between(5, 25) * 60_000);
        orderRows.push({ id, number: formatOrderNumber(code, counters[b.id]), branchId: b.id, channel: "online", fulfillment: "pickup", status, customerId: customer.id, customerName: customer.name, customerPhone: customer.phone, customerEmail: customer.email, pickupAt: new Date(now.getTime() + between(20, 90) * 60_000), subtotal: t.subtotal, discountTotal: 0, vatable: t.vatable, vat: t.vat, vatExempt: 0, deliveryFee: 0, total: t.total, placedAt, paidAt: placedAt });
        for (const l of lines) lineRows.push({ id: ++lid, orderId: id, productId: l.p.id, variantId: l.v.id, productName: l.p.name, variantName: l.v.name, modifiers: l.mods.map((m) => ({ id: m.id, name: m.name, priceDelta: m.priceDelta })), unitPrice: l.unit, qty: l.qty, lineTotal: l.unit * l.qty });
        paymentRows.push({ id: ++pid, orderId: id, method: "online_demo", amount: t.total, change: 0, createdAt: placedAt });
      }
    }

    await insertAll(tx, s.shifts, shiftRows);
    await insertAll(tx, s.orders, orderRows);
    await insertAll(tx, s.orderLines, lineRows);
    await insertAll(tx, s.orderDiscounts, discountRows);
    await insertAll(tx, s.payments, paymentRows);
    await insertAll(tx, s.orderCounters, Object.entries(counters).map(([b, n]) => ({ branchId: Number(b), lastNumber: n })));
    stats.orders = orderRows.length;
    stats.orderLines = lineRows.length;

    /* ── Inventory: suppliers, POs, transfers, counts, movements, levels ── */
    await insertAll(tx, s.suppliers, SUPPLIERS.map((x, i) => ({ id: i + 1, ...x })));
    const movementRows: (typeof s.inventoryMovements.$inferInsert)[] = [];
    let mvid = 0;
    const net = new Map<string, number>(); // `${branch}:${item}` → sum of non-opening movements
    const move = (branch: number, item: number, qtyDelta: number, reason: string, createdAt: Date, refType?: string, refId?: number, userId?: number) => {
      const q = Math.round(qtyDelta * 1000) / 1000;
      movementRows.push({ id: ++mvid, branchId: branch, itemId: item, qtyDelta: q, reason, refType: refType ?? null, refId: refId ?? null, userId: userId ?? null, createdAt });
      net.set(`${branch}:${item}`, (net.get(`${branch}:${item}`) ?? 0) + q);
    };
    for (const [key, q] of usage) {
      const [b, d, item] = key.split(":").map(Number);
      move(b, item, -q, "sale", at(d, 22 * 60 + 30), "daily_sales");
    }

    const poRows: (typeof s.purchaseOrders.$inferInsert)[] = [];
    const polRows: (typeof s.purchaseOrderLines.$inferInsert)[] = [];
    const poStatuses = ["received", "received", "received", "received", "received", "sent", "sent", "sent", "sent", "draft", "draft", "draft", "cancelled", "cancelled"];
    let polid = 0;
    poStatuses.forEach((status, i) => {
      const id = i + 1;
      const supplierIdx = i % SUPPLIERS.length;
      const category = Object.entries(SUPPLIER_FOR_CATEGORY).find(([, v]) => v === supplierIdx)?.[0] ?? "Coffee";
      const items = invRows.filter((r) => r.category === category);
      const branch = i % 3 === 0 ? branchId.HQ : cafes[i % cafes.length].id;
      const daysAgo = status === "received" ? between(5, 50) : status === "sent" ? between(1, 4) : between(0, 2);
      const createdAt = at(daysAgo, 9 * 60 + between(0, 300));
      const receivedAt = status === "received" ? at(daysAgo - 2, 10 * 60) : null;
      poRows.push({ id, number: `PO-${year}-${String(100 + id).padStart(4, "0")}`, branchId: branch, supplierId: supplierIdx + 1, status, createdAt, expectedAt: at(daysAgo - SUPPLIERS[supplierIdx].leadDays, 10 * 60), receivedAt, createdBy: branch === branchId.HQ ? HQOPS : MANAGER });
      const chosen = items.slice(0, Math.max(2, Math.min(items.length, between(2, 5))));
      for (const it of chosen) {
        const q = it.unit === "pc" ? between(50, 300) : between(5, 30) * 1000;
        polRows.push({ id: ++polid, purchaseOrderId: id, itemId: it.id, qty: q, unitCost: it.costPerUnit });
        if (receivedAt) move(branch, it.id, q, "receive", receivedAt, "purchase_order", id, branch === branchId.HQ ? HQOPS : MANAGER);
      }
    });
    await insertAll(tx, s.purchaseOrders, poRows);
    await insertAll(tx, s.purchaseOrderLines, polRows);

    const trRows: (typeof s.transfers.$inferInsert)[] = [];
    const tlRows: (typeof s.transferLines.$inferInsert)[] = [];
    const trStatuses = ["received", "received", "received", "received", "received", "in_transit", "in_transit", "in_transit", "requested", "requested", "requested", "cancelled"];
    const pastryItems = invRows.filter((r) => r.category === "Pastry (commissary)" || r.category === "Retail");
    let tlid = 0;
    trStatuses.forEach((status, i) => {
      const id = i + 1;
      const to = cafes[i % cafes.length].id;
      const daysAgo = status === "received" ? between(3, 40) : status === "in_transit" ? 0 : between(0, 1);
      const createdAt = at(daysAgo, 6 * 60 + between(0, 120));
      trRows.push({ id, number: `TR-${year}-${String(200 + id).padStart(4, "0")}`, fromBranchId: branchId.HQ, toBranchId: to, status, createdAt, shippedAt: status === "received" || status === "in_transit" ? new Date(createdAt.getTime() + 3600_000) : null, receivedAt: status === "received" ? new Date(createdAt.getTime() + 3 * 3600_000) : null, createdBy: HQOPS });
      const start = between(0, pastryItems.length - 4);
      for (const it of pastryItems.slice(start, start + between(2, 4))) {
        const q = between(12, 48);
        tlRows.push({ id: ++tlid, transferId: id, itemId: it.id, qty: q });
        if (status === "received" || status === "in_transit") move(branchId.HQ, it.id, -q, "transfer_out", new Date(createdAt.getTime() + 3600_000), "transfer", id, HQOPS);
        if (status === "received") move(to, it.id, q, "transfer_in", new Date(createdAt.getTime() + 3 * 3600_000), "transfer", id, MANAGER);
      }
    });
    await insertAll(tx, s.transfers, trRows);
    await insertAll(tx, s.transferLines, tlRows);

    // Target levels today: mostly healthy, some low, two negative (error states to resolve)
    const levelRows: (typeof s.inventoryLevels.$inferInsert)[] = [];
    const finalQty = new Map<string, number>();
    for (const b of branchRows) {
      for (const it of invRows) {
        let q = Math.round(it.reorderPoint * (1.2 + rand() * 3) * (b.kind === "commissary" ? 4 : 1));
        if (chance(0.08)) q = Math.round(it.reorderPoint * rand() * 0.95);
        if ((b.code === "MKT" && it.sku === "MILK-OAT") || (b.code === "BGC" && it.sku === "CUP-16")) q = it.sku === "MILK-OAT" ? -360 : -12;
        finalQty.set(`${b.id}:${it.id}`, q);
      }
    }

    const scRows: (typeof s.stockCounts.$inferInsert)[] = [];
    const sclRows: (typeof s.stockCountLines.$inferInsert)[] = [];
    let sclid = 0;
    ["approved", "approved", "submitted", "submitted", "open", "open"].forEach((status, i) => {
      const id = i + 1;
      const b = cafes[i % cafes.length];
      const daysAgo = status === "approved" ? between(10, 30) : status === "submitted" ? between(1, 3) : 0;
      const createdAt = at(daysAgo, 21 * 60 + 30);
      scRows.push({ id, branchId: b.id, status, createdBy: MANAGER, createdAt, completedAt: status === "open" ? null : new Date(createdAt.getTime() + 3600_000) });
      const items = invRows.filter((r) => r.category === "Pastry (commissary)" || r.category === "Dairy & alt milk").slice(0, 10);
      items.forEach((it, k) => {
        const expected = finalQty.get(`${b.id}:${it.id}`) ?? 0;
        const counted = status === "open" && k > 5 ? null : Math.max(0, Math.round(expected + (chance(0.3) ? between(-3, 2) * (it.unit === "pc" ? 1 : 100) : 0)));
        sclRows.push({ id: ++sclid, stockCountId: id, itemId: it.id, expectedQty: Math.max(0, expected), countedQty: counted });
        if (status === "approved" && counted !== null && counted !== Math.max(0, expected)) {
          move(b.id, it.id, counted - Math.max(0, expected), "count_adjust", new Date(createdAt.getTime() + 3600_000), "stock_count", id, MANAGER);
        }
      });
    });
    await insertAll(tx, s.stockCounts, scRows);
    await insertAll(tx, s.stockCountLines, sclRows);

    // A little waste for realism
    for (const b of cafes) {
      for (let k = 0; k < 4; k++) {
        const it = pick(invRows.filter((r) => r.category === "Pastry (commissary)"));
        move(b.id, it.id, -between(1, 4), "waste", at(between(1, 30), 21 * 60 + 45), undefined, undefined, MANAGER);
      }
    }

    // Opening balance = final − everything else, dated before the history starts
    for (const b of branchRows) {
      for (const it of invRows) {
        const key = `${b.id}:${it.id}`;
        const final = finalQty.get(key) ?? 0;
        const opening = Math.round((final - (net.get(key) ?? 0)) * 1000) / 1000;
        movementRows.push({ id: ++mvid, branchId: b.id, itemId: it.id, qtyDelta: opening, reason: "opening", refType: null, refId: null, userId: HQOPS, createdAt: at(DAYS + 1, 6 * 60) });
        levelRows.push({ branchId: b.id, itemId: it.id, qty: final, updatedAt: now });
      }
    }
    await insertAll(tx, s.inventoryMovements, movementRows);
    await insertAll(tx, s.inventoryLevels, levelRows);
    stats.movements = movementRows.length;

    /* ── Catering CRM ── */
    await insertAll(tx, s.cateringPackages, PACKAGES.map((p, i) => ({ id: i + 1, ...p })));
    const accountRows = ACCOUNT_NAMES.map(([name, industry, city], i) => ({ id: i + 1, name, industry, city, address: `${between(2, 40)}/F, ${pick(["Ayala", "Ortigas", "Timog", "Paseo", "Shaw"])} Avenue, ${city}`, phone: `(02) 8555-${String(300 + i).padStart(4, "0")}`, ownerId: SALES, createdAt: at(between(70, 400), 600) }));
    await insertAll(tx, s.accounts, accountRows);
    const contactRows: (typeof s.contacts.$inferInsert)[] = [];
    let ctid = 0;
    for (const a of accountRows) {
      const k = chance(0.4) ? 2 : 1;
      for (let j = 0; j < k; j++) {
        const first = pick(FIRST_NAMES);
        const last = pick(LAST_NAMES);
        contactRows.push({ id: ++ctid, accountId: a.id, name: `${first} ${last}`, title: pick(["Office Manager", "HR Lead", "Events Coordinator", "Executive Assistant", "Admin Officer"]), email: `${first}.${last.replace(/ /g, "")}.${a.id}@haraya.example`.toLowerCase(), phone: `0918 555 ${String(2000 + ctid).slice(-4)}` });
      }
    }
    await insertAll(tx, s.contacts, contactRows);

    const stagePlan: string[] = [
      ...Array(7).fill("lead"),
      ...Array(7).fill("qualified"),
      ...Array(9).fill("proposal"),
      ...Array(5).fill("negotiation"),
      ...Array(10).fill("won"),
      ...Array(3).fill("lost"),
    ];
    const oppRows: (typeof s.opportunities.$inferInsert)[] = [];
    const quoteRows: (typeof s.quotations.$inferInsert)[] = [];
    const qlRows: (typeof s.quotationLines.$inferInsert)[] = [];
    const coRows: (typeof s.cateringOrders.$inferInsert)[] = [];
    const actRows: (typeof s.activities.$inferInsert)[] = [];
    let qid = 0, qseq = 11, qlid = 0, coid = 0, aid = 0, wonIndex = 0;
    stagePlan.forEach((stage, i) => {
      const id = i + 1;
      const account = accountRows[i % accountRows.length];
      const contact = contactRows.find((c) => c.accountId === account.id)!;
      const headcount = pick([25, 30, 40, 50, 60, 80, 100, 120, 150]);
      const pkgIdx = between(0, PACKAGES.length - 1);
      const pkg = PACKAGES[pkgIdx];
      const pax = Math.max(headcount, pkg.minPax);
      let eventIn: number;
      if (stage === "won") eventIn = wonIndex < 8 ? between(2, 30) : -between(5, 25);
      else if (stage === "lost") eventIn = -between(5, 40);
      else eventIn = between(10, 75);
      const createdDaysAgo = stage === "lead" ? between(0, 6) : between(8, 50);
      oppRows.push({ id, reference: `INQ-${year}-${String(id).padStart(5, "0")}`, accountId: account.id, contactId: contact.id, ownerId: SALES, name: `${account.name} — ${pick(EVENT_NAMES)}`, stage, eventDate: dateStr(eventIn), headcount: pax, valueEstimate: pax * pkg.pricePerHead, source: pick(["website", "website", "referral", "repeat", "walk_in"]), notes: stage === "lead" ? "Asked about the coffee cart and dietary options for the merienda table." : null, createdAt: at(createdDaysAgo, 10 * 60), updatedAt: at(Math.max(0, createdDaysAgo - 3), 15 * 60) });

      const mkQuote = (version: number, status: string, number: string, daysAgo: number) => {
        const qLines = [{ packageId: pkgIdx + 1, description: `${pkg.name} — ${pax} guests`, qty: pax, unitPrice: pkg.pricePerHead }];
        if (chance(0.5)) qLines.push({ packageId: null as unknown as number, description: "Additional barista, per hour", qty: between(2, 4), unitPrice: 75000 });
        const discountBps = version > 1 ? 1000 : pick([0, 0, 500]);
        const deliveryFee = pick([0, 150000, 250000]);
        const q = computeQuote({ lines: qLines, discountBps, deliveryFee });
        const qRow = { id: ++qid, number, version, opportunityId: id, status, token: crypto.randomBytes(18).toString("base64url"), discountBps, serviceChargeBps: 1000, deliveryFee, subtotal: q.subtotal, discountAmount: q.discountAmount, serviceCharge: q.serviceCharge, vat: q.vat, total: q.total, validUntil: dateStr(-daysAgo + 14), notes: "Prices include setup and clean-up. Final headcount needed 5 days before the event.", sentAt: status === "draft" ? null : at(daysAgo, 11 * 60), respondedAt: status === "accepted" || status === "declined" ? at(Math.max(0, daysAgo - 2), 16 * 60) : null, createdBy: SALES, createdAt: at(daysAgo, 10 * 60) };
        quoteRows.push(qRow);
        qLines.forEach((l, k) => qlRows.push({ id: ++qlid, quotationId: qRow.id, packageId: l.packageId || null, description: l.description, qty: l.qty, unitPrice: l.unitPrice, lineTotal: l.qty * l.unitPrice, sort: k }));
        return qRow;
      };
      const number = formatQuoteNumber(year, ++qseq);
      if (stage === "qualified" && i % 3 === 0) mkQuote(1, "draft", number, 1);
      if (stage === "proposal") mkQuote(1, "sent", number, between(2, 10));
      if (stage === "negotiation") {
        if (i % 2 === 0) mkQuote(1, "superseded", number, between(8, 14));
        mkQuote(i % 2 === 0 ? 2 : 1, "sent", number, between(1, 6));
      }
      if (stage === "lost") mkQuote(1, "declined", number, between(10, 30));
      if (stage === "won") {
        const q = mkQuote(1, "accepted", number, between(5, 30));
        const upcoming = wonIndex < 8;
        const deposit = Math.round(q.total / 2);
        coRows.push({ id: ++coid, number: `CAT-${year}-${String(coid).padStart(4, "0")}`, quotationId: q.id, opportunityId: id, accountId: account.id, branchId: branchId.HQ, eventDate: dateStr(eventIn), headcount: pax, address: account.address, total: q.total, depositDue: deposit, depositPaid: upcoming ? (chance(0.6) ? deposit : 0) : q.total, status: upcoming ? (eventIn <= 5 ? "in_prep" : "confirmed") : "delivered", createdAt: at(between(3, 20), 14 * 60) });
        wonIndex++;
      }
      // Activities
      const kinds: [string, string][] = [
        ["call", "Discovery call: confirmed headcount, venue access and preferred drinks."],
        ["email", "Sent menu options and package comparison."],
        ["meeting", "Tasting at Legazpi Village with the events team."],
        ["note", "Prefers oat milk available for a third of guests."],
      ];
      const nAct = stage === "lead" ? 1 : between(2, 4);
      for (let k = 0; k < nAct; k++) {
        const [kind, body] = kinds[k % kinds.length];
        const done = stage !== "lead" || k > 0;
        actRows.push({ id: ++aid, opportunityId: id, userId: SALES, kind, body, createdAt: at(between(1, 40), 10 * 60 + k * 30), doneAt: done ? at(between(1, 30), 11 * 60) : null });
      }
      if (!["won", "lost"].includes(stage)) {
        actRows.push({ id: ++aid, opportunityId: id, userId: SALES, kind: "task", body: stage === "lead" ? "Call back to qualify date and budget." : "Follow up on the quotation.", dueAt: at(-between(0, 5), 10 * 60), createdAt: at(1, 9 * 60) });
      }
    });
    await insertAll(tx, s.opportunities, oppRows);
    await insertAll(tx, s.quotations, quoteRows);
    await insertAll(tx, s.quotationLines, qlRows);
    await insertAll(tx, s.cateringOrders, coRows);
    await insertAll(tx, s.activities, actRows);
    stats.quotations = quoteRows.length;

    /* ── Audit trail ── */
    const auditRows: (typeof s.auditLog.$inferInsert)[] = [
      { userId: OWNER, action: "settings.updated", entity: "app", entityId: "online_ordering", detail: { enabled: true }, createdAt: at(30, 9 * 60) },
      { userId: HQOPS, action: "menu.price_override", entity: "branch_product", entityId: "BGC/ube-latte", detail: { price: 19500 }, createdAt: at(21, 10 * 60) },
      { userId: MANAGER, action: "stock_count.submitted", entity: "stock_count", entityId: "3", createdAt: at(2, 22 * 60) },
      { userId: SALES, action: "quotation.sent", entity: "quotation", entityId: quoteRows[0]?.number, createdAt: at(4, 11 * 60) },
      { userId: HQOPS, action: "transfer.shipped", entity: "transfer", entityId: "TR-0206", createdAt: at(0, 7 * 60) },
      { userId: OWNER, action: "user.created", entity: "user", entityId: "17", createdAt: at(45, 9 * 60) },
    ];
    await insertAll(tx, s.auditLog, auditRows);

    /* ── Sequences + meta ── */
    for (const t of ["branches", "users", "categories", "inventory_items", "modifier_groups", "modifiers", "products", "product_variants", "recipes", "customers", "shifts", "orders", "order_lines", "order_discounts", "payments", "suppliers", "purchase_orders", "purchase_order_lines", "transfers", "transfer_lines", "stock_counts", "stock_count_lines", "inventory_movements", "catering_packages", "accounts", "contacts", "opportunities", "quotations", "quotation_lines", "catering_orders", "activities", "audit_log"]) {
      await tx.execute(sql.raw(`select setval(pg_get_serial_sequence('${t}', 'id'), coalesce((select max(id) from ${t}), 1))`));
    }
    await tx.execute(sql`select setval(pg_get_serial_sequence('quotations', 'id'), (select max(id) from quotations))`);
    await tx
      .insert(s.appMeta)
      .values([
        { key: "seed_version", value: SEED_VERSION },
        { key: "quote_seq", value: String(qseq) },
        { key: "seeded_at", value: now.toISOString() },
      ])
      .onConflictDoUpdate({ target: s.appMeta.key, set: { value: sql`excluded.value`, updatedAt: now } });
  });

  return stats;
}
