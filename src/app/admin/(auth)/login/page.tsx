import type { Metadata } from "next";
import { asc, inArray } from "drizzle-orm";
import { redirect } from "next/navigation";
import { getDb, schema } from "@/db";
import { getSessionUser } from "@/lib/auth";
import { getSiteState } from "@/lib/status";
import { homeFor, ROLE_LABEL, type Role } from "@/lib/rbac";
import { Logo, FICTION_NOTICE } from "@/components/brand/logo";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { LoginForm } from "./login-form";
import { demoLoginAction } from "../../actions";

export const metadata: Metadata = { title: "Staff sign in" };

const DEMO_EMAILS = ["amihan.reyes@haraya.example", "dakila.santos@haraya.example", "ligaya.cruz@haraya.example", "tala.bautista@haraya.example", "bayani.garcia@haraya.example"];

export default async function LoginPage() {
  const state = await getSiteState();
  const ready = state === "ready";
  if (ready) {
    const user = await getSessionUser();
    if (user) redirect(homeFor(user.role));
  }
  const demo = process.env.DEMO_MODE === "1" && ready;
  const demoUsers = demo
    ? await getDb()!
        .select({ id: schema.users.id, name: schema.users.name, role: schema.users.role, email: schema.users.email })
        .from(schema.users)
        .where(inArray(schema.users.email, DEMO_EMAILS))
        .orderBy(asc(schema.users.id))
    : [];

  return (
    <div className="grid w-full max-w-md gap-6">
      <div className="flex justify-center">
        <Logo />
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Staff sign in</CardTitle>
          <CardDescription>POS, kitchen, inventory, catering and reports.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-5">
          {state !== "ready" ? (
            <p role="status" className="rounded-md bg-warning-soft px-3 py-2 text-sm text-warning">
              {state === "not-configured" ? "The database isn't connected yet, so sign-in is unavailable." : state === "setting-up" ? "The database is still being set up. Try again in a minute." : "The database can't be reached right now."}
            </p>
          ) : null}
          <LoginForm disabled={!ready} />
          {demo && demoUsers.length > 0 ? (
            <div className="grid gap-2 border-t border-border pt-4">
              <p className="text-sm font-medium">Demo accounts</p>
              <p className="text-xs text-bean">One click signs you in as that role. Shown only while demo mode is on.</p>
              <div className="grid gap-2">
                {demoUsers.map((u) => (
                  <form key={u.id} action={demoLoginAction}>
                    <input type="hidden" name="userId" value={u.id} />
                    <Button type="submit" variant="outline" className="h-auto w-full justify-between py-2.5">
                      <span className="text-left">
                        <span className="block font-medium">{u.name}</span>
                        <span className="block text-xs text-bean">{u.email}</span>
                      </span>
                      <span className="text-xs text-terracotta-deep">{ROLE_LABEL[u.role as Role] ?? u.role}</span>
                    </Button>
                  </form>
                ))}
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>
      <p className="text-center text-xs text-bean">{FICTION_NOTICE}</p>
    </div>
  );
}
