import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { getSessionUser } from "@/lib/auth";
import { homeFor } from "@/lib/rbac";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default async function DeniedPage() {
  const user = await getSessionUser();
  return (
    <Card className="w-full max-w-md">
      <CardContent className="grid gap-4 p-8 text-center">
        <ShieldAlert className="mx-auto size-8 text-terracotta-deep" aria-hidden />
        <h1 className="text-2xl font-semibold">That area isn&apos;t part of your role</h1>
        <p className="text-sm text-bean">Ask the owner if you need access. Everything you can use is in your menu.</p>
        <Button asChild>
          <Link href={user ? homeFor(user.role) : "/admin/login"}>Back to my workspace</Link>
        </Button>
      </CardContent>
    </Card>
  );
}
