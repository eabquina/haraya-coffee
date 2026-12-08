"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireArea } from "@/lib/auth";
import * as admin from "@/lib/server/admin";

export async function createUserAction(input: { name: string; email: string; role: string; branchId: number | null }) {
  const user = await requireArea("users");
  const p = z.object({ name: z.string().trim().min(2, "Enter a name.").max(80), email: z.string().max(120), role: z.string(), branchId: z.number().int().nullable() }).safeParse(input);
  if (!p.success) return { ok: false as const, error: p.error.issues[0].message };
  return admin.guard(async () => {
    const u = await admin.createUser(user, p.data);
    revalidatePath("/admin/users");
    // The temporary password is returned once and never stored in plain text or logged.
    return { message: "User created.", email: u.email, password: u.password };
  });
}

export async function setUserActiveAction(id: number, active: boolean) {
  const user = await requireArea("users");
  return admin.guard(async () => {
    await admin.setUserActive(user, id, active);
    revalidatePath("/admin/users");
    return { message: active ? "User reactivated." : "User deactivated and signed out." };
  });
}
