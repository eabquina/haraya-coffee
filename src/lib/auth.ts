import "server-only";
import crypto from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq, gt } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { can, type Area } from "@/lib/rbac";

export const SESSION_COOKIE = "haraya_session";
const SESSION_DAYS = 7;

let secretCache: Buffer | null = null;

/** 32-byte secret generated on first use and kept in app_meta; there is no env var for it. */
async function getSecret(): Promise<Buffer> {
  if (secretCache) return secretCache;
  const db = getDb();
  if (!db) throw new Error("Database is not connected");
  await db
    .insert(schema.appMeta)
    .values({ key: "session_secret", value: crypto.randomBytes(32).toString("hex") })
    .onConflictDoNothing();
  const [row] = await db.select().from(schema.appMeta).where(eq(schema.appMeta.key, "session_secret"));
  secretCache = Buffer.from(row.value, "hex");
  return secretCache;
}

function sign(id: string, secret: Buffer) {
  return crypto.createHmac("sha256", secret).update(id).digest("base64url");
}

export async function createSession(userId: number) {
  const db = getDb();
  if (!db) throw new Error("Database is not connected");
  const secret = await getSecret();
  const id = crypto.randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await db.insert(schema.sessions).values({ id, userId, expiresAt });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, `${id}.${sign(id, secret)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export type SessionUser = {
  id: number;
  name: string;
  email: string;
  role: string;
  branchId: number | null;
};

export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const db = getDb();
  if (!db) return null;
  const raw = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!raw) return null;
  const [id, mac] = raw.split(".");
  if (!id || !mac) return null;
  const expected = sign(id, await getSecret());
  const a = Buffer.from(mac);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  const [row] = await db
    .select({
      id: schema.users.id,
      name: schema.users.name,
      email: schema.users.email,
      role: schema.users.role,
      branchId: schema.users.branchId,
      active: schema.users.active,
    })
    .from(schema.sessions)
    .innerJoin(schema.users, eq(schema.sessions.userId, schema.users.id))
    .where(and(eq(schema.sessions.id, id), gt(schema.sessions.expiresAt, new Date())));
  if (!row || !row.active) return null;
  return { id: row.id, name: row.name, email: row.email, role: row.role, branchId: row.branchId };
});

export async function destroySession() {
  const jar = await cookies();
  const raw = jar.get(SESSION_COOKIE)?.value;
  const db = getDb();
  if (raw && db) await db.delete(schema.sessions).where(eq(schema.sessions.id, raw.split(".")[0]));
  jar.delete(SESSION_COOKIE);
}

/** For pages: redirect to login, or back to the dashboard with a notice when the role can't open this area. */
export async function requireArea(area: Area): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/admin/login");
  if (!can(user.role, area)) redirect(`/admin/denied?area=${area}`);
  return user;
}

/** For route handlers and server actions: returns a status instead of redirecting. */
export async function checkArea(area: Area): Promise<{ user: SessionUser } | { status: 401 | 403 }> {
  const user = await getSessionUser();
  if (!user) return { status: 401 };
  if (!can(user.role, area)) return { status: 403 };
  return { user };
}

export async function audit(userId: number | null, action: string, entity: string, entityId?: string | number, detail?: Record<string, unknown>) {
  const db = getDb();
  if (!db) return;
  await db.insert(schema.auditLog).values({ userId, action, entity, entityId: entityId?.toString(), detail });
}
