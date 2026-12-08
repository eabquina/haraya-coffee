"use server";

import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { audit, createSession, destroySession, getSessionUser } from "@/lib/auth";
import { homeFor } from "@/lib/rbac";

let dummy: string | null = null;
const dummyHash = () => (dummy ??= bcrypt.hashSync(crypto.randomUUID(), 10));

export type LoginState = { error?: string } | undefined;

const LoginInput = z.object({ email: z.email().max(200), password: z.string().min(1).max(200) });

export async function loginAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const db = getDb();
  if (!db) return { error: "The database isn't connected yet." };
  const parsed = LoginInput.safeParse({ email: formData.get("email"), password: formData.get("password") });
  if (!parsed.success) return { error: "Enter your work email and password." };
  const [user] = await db.select().from(schema.users).where(eq(schema.users.email, parsed.data.email.toLowerCase()));
  // Compare against a dummy hash when the user is unknown so timing doesn't reveal which emails exist.
  const ok = await bcrypt.compare(parsed.data.password, user?.passwordHash ?? dummyHash());
  if (!user || !ok || !user.active) return { error: "That email and password don't match an active account." };
  await createSession(user.id);
  await audit(user.id, "auth.login", "user", user.id);
  redirect(homeFor(user.role));
}

/** One-click sign-in for the demo panel. Refused unless DEMO_MODE=1. */
export async function demoLoginAction(formData: FormData) {
  if (process.env.DEMO_MODE !== "1") redirect("/admin/login");
  const db = getDb();
  if (!db) redirect("/admin/login");
  const id = z.coerce.number().int().positive().safeParse(formData.get("userId"));
  if (!id.success) redirect("/admin/login");
  const [user] = await db.select().from(schema.users).where(eq(schema.users.id, id.data));
  if (!user || !user.active) redirect("/admin/login");
  await createSession(user.id);
  await audit(user.id, "auth.demo_login", "user", user.id);
  redirect(homeFor(user.role));
}

export async function logoutAction() {
  const user = await getSessionUser();
  if (user) await audit(user.id, "auth.logout", "user", user.id);
  await destroySession();
  redirect("/admin/login");
}
