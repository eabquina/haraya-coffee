import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { DatabaseZap } from "lucide-react";
import { getDb, schema } from "@/db";
import { getSessionUser } from "@/lib/auth";
import { getSiteState } from "@/lib/status";
import { can, ROLE_LABEL, type Role } from "@/lib/rbac";
import { ADMIN_NAV } from "@/components/admin/nav";
import { Sidebar } from "@/components/admin/sidebar";
import { Logo, FICTION_NOTICE } from "@/components/brand/logo";
import { logoutAction } from "../actions";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const state = await getSiteState();
  if (state !== "ready") {
    return (
      <main className="flex flex-1 flex-col items-center justify-center gap-4 bg-crema px-6 py-24 text-center">
        <Logo />
        <DatabaseZap className="size-8 text-terracotta-deep" aria-hidden />
        <h1 className="text-2xl font-semibold">
          {state === "not-configured" ? "The database isn't connected" : state === "setting-up" ? "The database is being set up" : "The database can't be reached"}
        </h1>
        <p className="max-w-md text-sm text-bean">
          {state === "not-configured"
            ? "This deployment has no DATABASE_URL yet. Create a database for the project and redeploy; migrations and demo data load automatically on start."
            : state === "setting-up"
              ? "Migrations and demo data are loading. This takes under a minute — refresh shortly."
              : "Check the database in the BossLabs console. /api/health shows the current status."}
        </p>
        <p className="text-xs text-bean">{FICTION_NOTICE}</p>
      </main>
    );
  }
  const user = await getSessionUser();
  if (!user) redirect("/admin/login");
  const branch = user.branchId ? (await getDb()!.select({ name: schema.branches.name }).from(schema.branches).where(eq(schema.branches.id, user.branchId)))[0] : null;
  const items = ADMIN_NAV.filter((i) => can(user.role, i.area));
  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      <Sidebar items={items} user={{ name: user.name, roleLabel: ROLE_LABEL[user.role as Role] ?? user.role }} branchName={branch?.name ?? null} logout={logoutAction} />
      <main className="min-w-0 flex-1 bg-background px-4 py-6 sm:px-6 lg:px-8">{children}</main>
    </div>
  );
}
