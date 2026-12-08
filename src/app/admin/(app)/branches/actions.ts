"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireArea } from "@/lib/auth";
import * as admin from "@/lib/server/admin";

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use 24-hour times like 07:00.");

export async function updateBranchAction(id: number, input: { opensAt: string; closesAt: string; isOpen: boolean; acceptsOnline: boolean }) {
  const user = await requireArea("branches");
  const p = z.object({ opensAt: hhmm, closesAt: hhmm, isOpen: z.boolean(), acceptsOnline: z.boolean() }).safeParse(input);
  if (!p.success) return { ok: false as const, error: p.error.issues[0].message };
  if (p.data.opensAt >= p.data.closesAt) return { ok: false as const, error: "Closing time must be after opening time." };
  return admin.guard(async () => {
    await admin.updateBranch(user, id, p.data);
    revalidatePath("/admin/branches");
    return { message: "Branch saved." };
  });
}
