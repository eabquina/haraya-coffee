import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, Users } from "lucide-react";
import { requireArea } from "@/lib/auth";
import { getPipeline } from "@/lib/server/catering";
import { formatPeso } from "@/lib/domain/money";
import { PageHeader, EmptyState } from "@/components/ui/states";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { STAGE_LABEL, STAGE_TONE } from "@/components/catering/shared";
import { StageMover } from "@/components/catering/stage-mover";

export const metadata: Metadata = { title: "Catering pipeline" };

export default async function CateringPipelinePage() {
  await requireArea("catering");
  const columns = await getPipeline();
  const open = columns.filter((c) => !["won", "lost"].includes(c.stage)).reduce((s, c) => s + c.total, 0);
  return (
    <>
      <PageHeader
        title="Catering pipeline"
        description={`${formatPeso(open)} in open opportunities.`}
        actions={
          <Button asChild variant="outline">
            <Link href="/admin/catering/calendar">
              <CalendarDays aria-hidden /> Event calendar
            </Link>
          </Button>
        }
      />
      <div className="-mx-4 overflow-x-auto px-4 pb-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0" tabIndex={0} role="region" aria-label="Pipeline columns, scrolls sideways">
        <div className="grid min-w-max grid-flow-col auto-cols-[17rem] gap-4 xl:min-w-0 xl:auto-cols-fr xl:grid-cols-6">
          {columns.map((col) => (
            <section key={col.stage} aria-labelledby={`col-${col.stage}`} className="flex min-w-0 flex-col gap-3 rounded-lg bg-crema/60 p-3">
              <header className="flex items-start justify-between gap-2">
                <div>
                  <h2 id={`col-${col.stage}`} className="text-base font-semibold">
                    {STAGE_LABEL[col.stage]}
                  </h2>
                  <p className="text-xs text-bean">{formatPeso(col.total)}</p>
                </div>
                <Badge tone={STAGE_TONE[col.stage]}>{col.items.length}</Badge>
              </header>
              {col.items.length === 0 ? (
                <p className="rounded-md border border-dashed border-border px-3 py-6 text-center text-xs text-bean">Nothing here</p>
              ) : (
                <ul className="grid gap-3">
                  {col.items.map((o) => (
                    <li key={o.id} className="grid gap-2 rounded-md border border-border bg-surface p-3">
                      <div>
                        <Link href={`/admin/catering/${o.id}`} className="text-sm font-semibold text-roast underline-offset-2 hover:underline">
                          {o.accountName}
                        </Link>
                        <p className="text-xs text-bean">{o.reference}</p>
                      </div>
                      <p className="flex items-center justify-between text-xs text-bean">
                        <span>{o.eventDate ?? "Date TBD"}</span>
                        <span className="inline-flex items-center gap-1">
                          <Users className="size-3" aria-hidden />
                          {o.headcount ?? "?"}
                        </span>
                      </p>
                      <p className="text-sm font-medium">{formatPeso(o.value)}</p>
                      <StageMover id={o.id} stage={o.stage} label={`Move ${o.accountName} to stage`} />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>
      </div>
      {columns.every((c) => c.items.length === 0) ? <EmptyState title="No opportunities yet" body="Website inquiries land here as leads." /> : null}
    </>
  );
}
