import "server-only";
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { and, asc, count, desc, eq, gte, lt, max, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { ArtSpec } from "@/db/schema";
import { audit, type SessionUser } from "@/lib/auth";
import { can, ROLES } from "@/lib/rbac";
import journal from "../../../drizzle/meta/_journal.json";

export class AdminError extends Error {}
export type AdminResult<T = object> = ({ ok: true; message?: string } & T) | { ok: false; error: string };

/** Runs an admin mutation, turning AdminError into a user-facing message. */
export async function guard<T extends object = object>(fn: () => Promise<{ message?: string } & T>): Promise<AdminResult<T>> {
  try {
    return { ok: true, ...(await fn()) };
  } catch (e) {
    if (e instanceof AdminError) return { ok: false, error: e.message };
    console.error("admin action failed", e instanceof Error ? e.message : e);
    return { ok: false, error: "That didn't save. Try again." };
  }
}

/* ───────────── Menu ───────────── */

export function canChangeBranchMenu(user: SessionUser, branchId: number) {
  if (can(user.role, "menu_edit")) return true;
  return user.role === "branch_manager" && user.branchId === branchId;
}

export async function listMenuAdmin(branchId: number) {
  const d = db();
  const [cats, prods, variants, links, groups, bps] = await Promise.all([
    d.select().from(schema.categories).orderBy(asc(schema.categories.sort)),
    d.select().from(schema.products).orderBy(asc(schema.products.sort), asc(schema.products.id)),
    d.select().from(schema.productVariants).orderBy(asc(schema.productVariants.sort)),
    d.select().from(schema.productModifierGroups).orderBy(asc(schema.productModifierGroups.sort)),
    d.select().from(schema.modifierGroups),
    d.select().from(schema.branchProducts).where(eq(schema.branchProducts.branchId, branchId)),
  ]);
  return cats.map((c) => ({
    ...c,
    products: prods
      .filter((p) => p.categoryId === c.id)
      .map((p) => {
        const bp = bps.find((b) => b.productId === p.id);
        return {
          ...p,
          available: bp?.isAvailable ?? false,
          priceOverride: bp?.priceOverride ?? null,
          variants: variants.filter((v) => v.productId === p.id),
          groups: links.filter((l) => l.productId === p.id).map((l) => groups.find((g) => g.id === l.groupId)).filter((g): g is NonNullable<typeof g> => Boolean(g)),
        };
      }),
  }));
}

function assertMenuBranch(user: SessionUser, branchId: number) {
  if (!canChangeBranchMenu(user, branchId)) throw new AdminError("You can only change the menu for your own branch.");
}

export async function setAvailability(user: SessionUser, branchId: number, productId: number, available: boolean) {
  assertMenuBranch(user, branchId);
  await db()
    .insert(schema.branchProducts)
    .values({ branchId, productId, isAvailable: available })
    .onConflictDoUpdate({ target: [schema.branchProducts.branchId, schema.branchProducts.productId], set: { isAvailable: available } });
  await audit(user.id, "menu.availability", "branch_product", `${branchId}:${productId}`, { branchId, productId, available });
}

export async function setPriceOverride(user: SessionUser, branchId: number, productId: number, centavos: number | null) {
  assertMenuBranch(user, branchId);
  const d = db();
  const [existing] = await d
    .select()
    .from(schema.branchProducts)
    .where(and(eq(schema.branchProducts.branchId, branchId), eq(schema.branchProducts.productId, productId)));
  await d
    .insert(schema.branchProducts)
    .values({ branchId, productId, priceOverride: centavos, isAvailable: existing?.isAvailable ?? true })
    .onConflictDoUpdate({ target: [schema.branchProducts.branchId, schema.branchProducts.productId], set: { priceOverride: centavos } });
  await audit(user.id, "menu.price_override", "branch_product", `${branchId}:${productId}`, { branchId, productId, from: existing?.priceOverride ?? null, to: centavos });
}

export async function updateProduct(user: SessionUser, id: number, input: { name: string; description: string; basePrice: number; isActive: boolean }) {
  if (!can(user.role, "menu_edit")) throw new AdminError("Only the owner or HQ operations can edit products.");
  const [before] = await db().select().from(schema.products).where(eq(schema.products.id, id));
  if (!before) throw new AdminError("Product not found.");
  await db().update(schema.products).set(input).where(eq(schema.products.id, id));
  await audit(user.id, "product.updated", "product", id, {
    name: input.name,
    changes: Object.fromEntries((Object.keys(input) as (keyof typeof input)[]).filter((k) => before[k] !== input[k]).map((k) => [k, { from: before[k], to: input[k] }])),
  });
}

/** Default art when none is chosen: follows the category kind. */
export function defaultArt(kind: string): ArtSpec {
  if (kind === "food") return { shape: "pastry", base: "crema", accent: "terracotta", pattern: "none", garnish: "none" };
  if (kind === "merch") return { shape: "tote", base: "paper", accent: "terracotta", pattern: "none", garnish: "none" };
  return { shape: "cup", base: "roast", accent: "crema", pattern: "none", garnish: "steam" };
}

const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

export async function createProduct(user: SessionUser, input: { categoryId: number; name: string; description: string; basePrice: number }) {
  if (!can(user.role, "menu_edit")) throw new AdminError("Only the owner or HQ operations can add products.");
  const d = db();
  const [cat] = await d.select().from(schema.categories).where(eq(schema.categories.id, input.categoryId));
  if (!cat) throw new AdminError("Pick a category.");
  const base = slugify(input.name);
  if (!base) throw new AdminError("Give the product a name.");
  const row = await d.transaction(async (tx) => {
    let slug = base;
    for (let n = 2; ; n++) {
      const [hit] = await tx.select({ id: schema.products.id }).from(schema.products).where(eq(schema.products.slug, slug));
      if (!hit) break;
      slug = `${base}-${n}`;
    }
    const [{ top }] = await tx.select({ top: max(schema.products.sort) }).from(schema.products).where(eq(schema.products.categoryId, cat.id));
    const [p] = await tx
      .insert(schema.products)
      .values({ categoryId: cat.id, slug, name: input.name, description: input.description, basePrice: input.basePrice, art: defaultArt(cat.kind), isActive: true, sort: (top ?? 0) + 1 })
      .returning();
    await tx.insert(schema.productVariants).values({ productId: p.id, name: "Regular", sku: slug.toUpperCase() + "-REGULAR", priceDelta: 0, sort: 0 });
    return p;
  });
  await audit(user.id, "product.created", "product", row.id, { name: row.name, category: cat.slug, basePrice: row.basePrice });
  return row;
}

/* ───────────── Branches ───────────── */

export async function updateBranch(user: SessionUser, id: number, input: { opensAt: string; closesAt: string; isOpen: boolean; acceptsOnline: boolean }) {
  if (!can(user.role, "branches")) throw new AdminError("Not allowed.");
  const [before] = await db().select().from(schema.branches).where(eq(schema.branches.id, id));
  if (!before) throw new AdminError("Branch not found.");
  if (before.kind === "commissary" && input.acceptsOnline) throw new AdminError("The commissary doesn't take online orders.");
  await db().update(schema.branches).set(input).where(eq(schema.branches.id, id));
  await audit(user.id, "branch.updated", "branch", id, { code: before.code, ...input });
}

/* ───────────── Users ───────────── */

export async function listUsers() {
  return db()
    .select({
      id: schema.users.id,
      name: schema.users.name,
      email: schema.users.email,
      role: schema.users.role,
      active: schema.users.active,
      createdAt: schema.users.createdAt,
      branch: schema.branches.code,
    })
    .from(schema.users)
    .leftJoin(schema.branches, eq(schema.branches.id, schema.users.branchId))
    .orderBy(asc(schema.users.id));
}

const PASSWORD_ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function tempPassword() {
  return Array.from(crypto.randomBytes(12), (b) => PASSWORD_ALPHABET[b % PASSWORD_ALPHABET.length]).join("");
}

export async function createUser(actor: SessionUser, input: { name: string; email: string; role: string; branchId: number | null }) {
  if (actor.role !== "owner") throw new AdminError("Only the owner can manage users.");
  if (!(ROLES as readonly string[]).includes(input.role)) throw new AdminError("Pick a role.");
  const email = input.email.trim().toLowerCase();
  if (!/^[a-z0-9._+-]+@haraya\.example$/.test(email)) throw new AdminError("Use an @haraya.example email address.");
  const needsBranch = input.role === "branch_manager" || input.role === "cashier";
  if (needsBranch && !input.branchId) throw new AdminError("Branch managers and cashiers need a branch.");
  const branchId = needsBranch ? input.branchId : null;
  const d = db();
  const [dup] = await d.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.email, email));
  if (dup) throw new AdminError("That email is already in use.");
  const password = tempPassword();
  const passwordHash = await bcrypt.hash(password, 10);
  const [u] = await d.insert(schema.users).values({ name: input.name, email, role: input.role, branchId, passwordHash, active: true }).returning({ id: schema.users.id });
  await audit(actor.id, "user.created", "user", u.id, { email, role: input.role, branchId });
  return { id: u.id, email, password };
}

export async function setUserActive(actor: SessionUser, id: number, active: boolean) {
  if (actor.role !== "owner") throw new AdminError("Only the owner can manage users.");
  if (id === actor.id) throw new AdminError("You can't deactivate your own account.");
  const [u] = await db().update(schema.users).set({ active }).where(eq(schema.users.id, id)).returning({ email: schema.users.email });
  if (!u) throw new AdminError("User not found.");
  if (!active) await db().delete(schema.sessions).where(eq(schema.sessions.userId, id));
  await audit(actor.id, active ? "user.reactivated" : "user.deactivated", "user", id, { email: u.email });
}

/* ───────────── Audit ───────────── */

export const AUDIT_PAGE_SIZE = 50;

export type AuditFilter = { userId?: number; entity?: string; from?: string; to?: string; page: number };

const dayStart = (key: string) => new Date(`${key}T00:00:00+08:00`);

export async function listAudit(f: AuditFilter) {
  const d = db();
  const conds = [];
  if (f.userId) conds.push(eq(schema.auditLog.userId, f.userId));
  if (f.entity) conds.push(eq(schema.auditLog.entity, f.entity));
  if (f.from) conds.push(gte(schema.auditLog.createdAt, dayStart(f.from)));
  if (f.to) conds.push(lt(schema.auditLog.createdAt, new Date(dayStart(f.to).getTime() + 86_400_000)));
  const where = conds.length ? and(...conds) : undefined;
  const [[{ total }], rows, users, entities] = await Promise.all([
    d.select({ total: count() }).from(schema.auditLog).where(where),
    d
      .select({
        id: schema.auditLog.id,
        createdAt: schema.auditLog.createdAt,
        action: schema.auditLog.action,
        entity: schema.auditLog.entity,
        entityId: schema.auditLog.entityId,
        detail: schema.auditLog.detail,
        user: schema.users.name,
      })
      .from(schema.auditLog)
      .leftJoin(schema.users, eq(schema.users.id, schema.auditLog.userId))
      .where(where)
      .orderBy(desc(schema.auditLog.createdAt), desc(schema.auditLog.id))
      .limit(AUDIT_PAGE_SIZE)
      .offset((Math.max(1, f.page) - 1) * AUDIT_PAGE_SIZE),
    d.select({ id: schema.users.id, name: schema.users.name }).from(schema.users).orderBy(asc(schema.users.name)),
    d.selectDistinct({ entity: schema.auditLog.entity }).from(schema.auditLog).orderBy(asc(schema.auditLog.entity)),
  ]);
  return { total, rows, users, entities: entities.map((e) => e.entity) };
}

/* ───────────── Settings ───────────── */

export const SETTING_KEYS = {
  receiptFooter: "receipt_footer",
  serviceChargeNote: "service_charge_display",
} as const;

export const SETTING_DEFAULTS = {
  receiptFooter: "Salamat po! See you again at Haraya.",
  serviceChargeNote: "Catering quotes add a 10% service charge before VAT.",
};

export async function getSettings() {
  const rows = await db().select().from(schema.appMeta).where(sql`${schema.appMeta.key} in (${SETTING_KEYS.receiptFooter}, ${SETTING_KEYS.serviceChargeNote})`);
  const by = new Map(rows.map((r) => [r.key, r.value]));
  return {
    receiptFooter: by.get(SETTING_KEYS.receiptFooter) ?? SETTING_DEFAULTS.receiptFooter,
    serviceChargeNote: by.get(SETTING_KEYS.serviceChargeNote) ?? SETTING_DEFAULTS.serviceChargeNote,
  };
}

export async function saveSettings(user: SessionUser, input: { receiptFooter: string; serviceChargeNote: string }) {
  if (user.role !== "owner") throw new AdminError("Only the owner can change settings.");
  const before = await getSettings();
  const now = new Date();
  await db()
    .insert(schema.appMeta)
    .values([
      { key: SETTING_KEYS.receiptFooter, value: input.receiptFooter, updatedAt: now },
      { key: SETTING_KEYS.serviceChargeNote, value: input.serviceChargeNote, updatedAt: now },
    ])
    .onConflictDoUpdate({ target: schema.appMeta.key, set: { value: sql`excluded.value`, updatedAt: now } });
  await audit(user.id, "settings.updated", "app", "settings", {
    changed: (Object.keys(input) as (keyof typeof input)[]).filter((k) => before[k] !== input[k]),
  });
}

/** Read-only facts about this deployment. Never includes connection strings or secrets. */
export async function getSystemInfo() {
  const [seeded] = await db().select().from(schema.appMeta).where(eq(schema.appMeta.key, "seeded_at"));
  const tags = journal.entries.map((e) => e.tag);
  return {
    migration: tags[tags.length - 1] ?? "unknown",
    seededAt: seeded?.value ?? null,
    demoMode: process.env.DEMO_MODE === "1",
  };
}
