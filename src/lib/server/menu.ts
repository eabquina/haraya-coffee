import "server-only";
import { and, asc, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import type { ArtSpec } from "@/db/schema";

export type MenuModifier = { id: number; name: string; priceDelta: number };
export type MenuGroup = { id: number; name: string; minSelect: number; maxSelect: number; modifiers: MenuModifier[] };
export type MenuVariant = { id: number; name: string; priceDelta: number };
export type MenuProduct = {
  id: number;
  slug: string;
  name: string;
  description: string;
  price: number; // effective base price at this branch (override or base)
  art: ArtSpec;
  available: boolean;
  variants: MenuVariant[];
  groups: MenuGroup[];
};
export type MenuCategory = { id: number; slug: string; name: string; kind: string; products: MenuProduct[] };
export type BranchSummary = typeof schema.branches.$inferSelect;

export async function listBranches(opts: { retailOnly?: boolean } = {}) {
  const rows = await db().select().from(schema.branches).orderBy(asc(schema.branches.id));
  return opts.retailOnly ? rows.filter((b) => b.kind !== "commissary") : rows;
}

export async function getBranchByCode(code: string) {
  const [b] = await db().select().from(schema.branches).where(eq(schema.branches.code, code.toUpperCase()));
  return b ?? null;
}

/** Full menu for one branch, with branch price overrides and availability applied. */
export async function getMenu(branchId: number, opts: { kinds?: string[]; includeUnavailable?: boolean } = {}): Promise<MenuCategory[]> {
  const d = db();
  const [cats, prods, variants, links, groups, mods, bps] = await Promise.all([
    d.select().from(schema.categories).orderBy(asc(schema.categories.sort)),
    d.select().from(schema.products).where(eq(schema.products.isActive, true)).orderBy(asc(schema.products.sort)),
    d.select().from(schema.productVariants).orderBy(asc(schema.productVariants.sort)),
    d.select().from(schema.productModifierGroups).orderBy(asc(schema.productModifierGroups.sort)),
    d.select().from(schema.modifierGroups),
    d.select().from(schema.modifiers).orderBy(asc(schema.modifiers.sort)),
    d.select().from(schema.branchProducts).where(eq(schema.branchProducts.branchId, branchId)),
  ]);
  const bpBy = new Map(bps.map((b) => [b.productId, b]));
  const groupBy = new Map(
    groups.map((g) => [
      g.id,
      { id: g.id, name: g.name, minSelect: g.minSelect, maxSelect: g.maxSelect, modifiers: mods.filter((m) => m.groupId === g.id).map((m) => ({ id: m.id, name: m.name, priceDelta: m.priceDelta })) },
    ]),
  );
  return cats
    .filter((c) => !opts.kinds || opts.kinds.includes(c.kind))
    .map((c) => ({
      id: c.id,
      slug: c.slug,
      name: c.name,
      kind: c.kind,
      products: prods
        .filter((p) => p.categoryId === c.id)
        .map((p) => {
          const bp = bpBy.get(p.id);
          return {
            id: p.id,
            slug: p.slug,
            name: p.name,
            description: p.description,
            price: bp?.priceOverride ?? p.basePrice,
            art: p.art,
            available: bp ? bp.isAvailable : false,
            variants: variants.filter((v) => v.productId === p.id).map((v) => ({ id: v.id, name: v.name, priceDelta: v.priceDelta })),
            groups: links.filter((l) => l.productId === p.id).map((l) => groupBy.get(l.groupId)!).filter(Boolean),
          };
        })
        .filter((p) => opts.includeUnavailable || p.available),
    }))
    .filter((c) => c.products.length > 0);
}

export async function getProductsByIds(ids: number[]) {
  if (ids.length === 0) return [];
  return db().select().from(schema.products).where(and(inArray(schema.products.id, ids), eq(schema.products.isActive, true)));
}
