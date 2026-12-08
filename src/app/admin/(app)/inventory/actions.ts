"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireArea } from "@/lib/auth";
import * as inv from "@/lib/server/inventory";
import type { ActionResult } from "@/lib/server/inventory";

async function run(fn: () => Promise<string | void>, paths: string[]): Promise<ActionResult> {
  try {
    const message = await fn();
    for (const p of paths) revalidatePath(p);
    return { ok: true, message: message || undefined };
  } catch (e) {
    if (e instanceof inv.InvError) return { ok: false, error: e.message };
    console.error("inventory action failed", e instanceof Error ? e.message : e);
    return { ok: false, error: "That didn't save. Try again." };
  }
}

const qtyNum = z.number().finite().max(1_000_000);

export async function adjustStockAction(input: unknown): Promise<ActionResult> {
  const user = await requireArea("inventory");
  const p = z
    .object({ branchId: z.number().int(), itemId: z.number().int(), reason: z.enum(["waste", "count_adjust"]), qty: qtyNum, note: z.string().max(200).optional() })
    .safeParse(input);
  if (!p.success) return { ok: false, error: "Check the item and quantity." };
  return run(async () => {
    await inv.adjustStock(user, p.data);
    return "Stock updated.";
  }, ["/admin/inventory"]);
}

export async function createPurchaseOrderAction(input: unknown): Promise<ActionResult> {
  const user = await requireArea("inventory");
  const p = z
    .object({
      branchId: z.number().int(),
      supplierId: z.number().int(),
      send: z.boolean(),
      lines: z.array(z.object({ itemId: z.number().int(), qty: qtyNum.positive(), unitCostCentavos: z.number().finite().min(0).max(10_000_000) })).min(1).max(50),
    })
    .safeParse(input);
  if (!p.success) return { ok: false, error: "Check the supplier and lines: each needs an item and a quantity above zero." };
  return run(async () => `${await inv.createPurchaseOrder(user, p.data)} created.`, ["/admin/inventory/purchase-orders"]);
}

export async function receivePurchaseOrderAction(id: number): Promise<ActionResult> {
  const user = await requireArea("inventory");
  return run(async () => `${await inv.receivePurchaseOrder(user, id)} received. Stock updated.`, ["/admin/inventory", "/admin/inventory/purchase-orders"]);
}

export async function cancelPurchaseOrderAction(id: number): Promise<ActionResult> {
  const user = await requireArea("inventory");
  return run(async () => {
    await inv.cancelPurchaseOrder(user, id);
    return "Purchase order cancelled.";
  }, ["/admin/inventory/purchase-orders"]);
}

export async function createTransferAction(input: unknown): Promise<ActionResult> {
  const user = await requireArea("inventory");
  const p = z
    .object({
      fromBranchId: z.number().int(),
      toBranchId: z.number().int(),
      lines: z.array(z.object({ itemId: z.number().int(), qty: qtyNum.positive() })).min(1).max(50),
    })
    .safeParse(input);
  if (!p.success) return { ok: false, error: "Check the branches and lines: each needs an item and a quantity above zero." };
  return run(async () => `${await inv.createTransfer(user, p.data)} requested.`, ["/admin/inventory/transfers"]);
}

export async function dispatchTransferAction(id: number): Promise<ActionResult> {
  const user = await requireArea("inventory");
  return run(async () => `${await inv.dispatchTransfer(user, id)} is on its way. Stock left the sending branch.`, ["/admin/inventory", "/admin/inventory/transfers"]);
}

export async function receiveTransferAction(id: number): Promise<ActionResult> {
  const user = await requireArea("inventory");
  return run(async () => `${await inv.receiveTransfer(user, id)} received. Stock added.`, ["/admin/inventory", "/admin/inventory/transfers"]);
}

export async function cancelTransferAction(id: number): Promise<ActionResult> {
  const user = await requireArea("inventory");
  return run(async () => {
    await inv.cancelTransfer(user, id);
    return "Transfer cancelled.";
  }, ["/admin/inventory/transfers"]);
}

export async function startCountAction(branchId: number): Promise<ActionResult & { id?: number }> {
  const user = await requireArea("inventory");
  let id: number | undefined;
  const r = await run(async () => {
    id = await inv.startCount(user, branchId);
    return "Count started. Stock levels were snapshotted.";
  }, ["/admin/inventory/counts"]);
  return { ...r, id };
}

export async function saveCountAction(id: number, entries: { lineId: number; counted: number | null }[], post: boolean): Promise<ActionResult> {
  const user = await requireArea("inventory");
  const parsed = z.array(z.object({ lineId: z.number().int(), counted: z.number().finite().min(0).max(10_000_000).nullable() })).max(1000).safeParse(entries);
  if (!parsed.success) return { ok: false, error: "Counted quantities must be zero or more." };
  return run(
    async () => {
      await inv.saveCount(user, id, parsed.data);
      if (!post) return "Counts saved.";
      const n = await inv.postCount(user, id);
      return n === 0 ? "Count posted. No variances." : `Count posted. ${n} adjustment${n === 1 ? "" : "s"} recorded.`;
    },
    ["/admin/inventory", "/admin/inventory/counts", `/admin/inventory/counts/${id}`],
  );
}
