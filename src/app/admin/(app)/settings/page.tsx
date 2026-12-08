import { requireArea } from "@/lib/auth";
import { PageHeader } from "@/components/ui/states";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatManila } from "@/lib/domain/money";
import { getSettings, getSystemInfo } from "@/lib/server/admin";
import { SettingsForm } from "@/components/menu-admin/settings-form";

export default async function SettingsPage() {
  await requireArea("settings");
  const [settings, info] = await Promise.all([getSettings(), getSystemInfo()]);
  return (
    <>
      <PageHeader title="Settings" description="A few app-wide details, and read-only facts about this deployment." />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Printed and quoted text</CardTitle>
            <CardDescription>Shown as typed. The service charge note is for display only; the 10% rate itself is fixed in the quotation rules.</CardDescription>
          </CardHeader>
          <CardContent>
            <SettingsForm initial={settings} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>System</CardTitle>
            <CardDescription>Read only.</CardDescription>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-3 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-bean">Latest migration</dt>
                <dd className="font-mono">{info.migration}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-bean">Demo data seeded</dt>
                <dd>{info.seededAt ? formatManila(info.seededAt) : "Not recorded"}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-bean">Demo mode</dt>
                <dd>
                  <Badge tone={info.demoMode ? "brand" : "neutral"}>{info.demoMode ? "On" : "Off"}</Badge>
                </dd>
              </div>
            </dl>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
