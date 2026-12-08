"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireArea } from "@/lib/auth";
import { parsePeso } from "@/lib/domain/money";
import * as admin from "@/lib/server/admin";

const done = (m: string) => {
  revalidatePath("/admin/menu");
  return { message: m };
};

export async function setAvailabilityAction(branchId: number, productId: number, available: boolean) {
  const user = await requireArea("menu");
  return admin.guard(async () => {
    await admin.setAvailability(user, branchId, productId, available);
    return done(available ? "Back on the menu here." : "Marked unavailable here.");
  });
}

export async function setPriceOverrideAction(branchId: number, productId: number, input: string) {
  const user = await requireArea("menu");
  const text = input.trim();
  const centavos = text === "" ? null : parsePeso(text);
  if (centavos !== null && (centavos < 0 || centavos > 10_000_000)) return { ok: false as const, error: "Enter a price like 150 or 150.50." };
  if (text !== "" && centavos === null) return { ok: false as const, error: "Enter a price like 150 or 150.50." };
  return admin.guard(async () => {
    await admin.setPriceOverride(user, branchId, productId, centavos);
    return done(centavos === null ? "Price override removed." : "Branch price saved.");
  });
}

const productShape = z.object({
  name: z.string().trim().min(2, "Give the product a name.").max(80),
  description: z.string().trim().min(2, "Add a short description.").max(300),
  price: z.string(),
});

export async function updateProductAction(id: number, input: { name: string; description: string; price: string; isActive: boolean }) {
  const user = await requireArea("menu_edit");
  const p = productShape.safeParse(input);
  const basePrice = parsePeso(input.price);
  if (!p.success) return { ok: false as const, error: p.error.issues[0].message };
  if (basePrice === null || basePrice < 0) return { ok: false as const, error: "Enter a base price like 150 or 150.50." };
  return admin.guard(async () => {
    await admin.updateProduct(user, id, { name: p.data.name, description: p.data.description, basePrice, isActive: Boolean(input.isActive) });
    return done("Product saved.");
  });
}

export async function createProductAction(input: { categoryId: number; name: string; description: string; price: string }) {
  const user = await requireArea("menu_edit");
  const p = productShape.safeParse(input);
  const basePrice = parsePeso(input.price);
  if (!p.success) return { ok: false as const, error: p.error.issues[0].message };
  if (basePrice === null || basePrice < 0) return { ok: false as const, error: "Enter a base price like 150 or 150.50." };
  return admin.guard(async () => {
    const row = await admin.createProduct(user, { categoryId: Number(input.categoryId), name: p.data.name, description: p.data.description, basePrice });
    return done(`${row.name} added. Switch it on for each branch that sells it.`);
  });
}
