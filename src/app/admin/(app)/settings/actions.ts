"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireArea } from "@/lib/auth";
import * as admin from "@/lib/server/admin";

export async function saveSettingsAction(input: { receiptFooter: string; serviceChargeNote: string }) {
  const user = await requireArea("settings");
  const p = z.object({ receiptFooter: z.string().trim().min(1, "The receipt footer can't be empty.").max(120), serviceChargeNote: z.string().trim().min(1, "Add a note.").max(200) }).safeParse(input);
  if (!p.success) return { ok: false as const, error: p.error.issues[0].message };
  return admin.guard(async () => {
    await admin.saveSettings(user, p.data);
    revalidatePath("/admin/settings");
    return { message: "Settings saved." };
  });
}
