import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ChevronLeft, ChevronRight, Users } from "lucide-react";
import { requireArea } from "@/lib/auth";
import { addDaysKey, getCalendarEvents, parseMonth, todayManila } from "@/lib/server/catering";
import { PageHeader, EmptyState } from "@/components/ui/states";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Catering calendar" };

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const monthKey = (y: number, m: number) => `${y}-${String(m).padStart(2, "0")}`;
const STATUS_TONE: Record<string, "info" | "warning" | "success" | "ube"> = { confirmed: "info", in_prep: "warning", delivered: "success", won: "ube" };

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  await requireArea("catering");
  const { month: raw } = await searchParams;
  const { year, month } = parseMonth(raw);
  const { events } = await getCalendarEvents(year, month);
  const prev = month === 1 ? monthKey(year - 1, 12) : monthKey(year, month - 1);
  const next = month === 12 ? monthKey(year + 1, 1) : monthKey(year, month + 1);
  const title = new Intl.DateTimeFormat("en-PH", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(year, month - 1, 1)));
  const today = todayManila();

  const firstKey = `${monthKey(year, month)}-01`;
  const startDow = new Date(`${firstKey}T00:00:00Z`).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cells: (string | null)[] = [...Array(startDow).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => addDaysKey(firstKey, i))];
  while (cells.length % 7) cells.push(null);
  const byDate = new Map<string, typeof events>();
  for (const e of events) byDate.set(e.date, [...(byDate.get(e.date) ?? []), e]);

  return (
    <>
      <Link href="/admin/catering" className="mb-3 inline-flex items-center gap-1 text-sm text-bean hover:text-roast">
        <ArrowLeft className="size-4" aria-hidden /> Pipeline
      </Link>
      <PageHeader
        title="Event calendar"
        description={`${events.length} event${events.length === 1 ? "" : "s"} in ${title}.`}
        actions={
          <nav aria-label="Month" className="flex items-center gap-2">
            <Button asChild variant="outline" size="icon" aria-label="Previous month">
              <Link href={`/admin/catering/calendar?month=${prev}`}>
                <ChevronLeft aria-hidden />
              </Link>
            </Button>
            <p className="min-w-36 text-center font-display text-lg" aria-live="polite">
              {title}
            </p>
            <Button asChild variant="outline" size="icon" aria-label="Next month">
              <Link href={`/admin/catering/calendar?month=${next}`}>
                <ChevronRight aria-hidden />
              </Link>
            </Button>
          </nav>
        }
      />

      <div className="hidden overflow-hidden rounded-lg border border-border bg-surface md:block" role="grid" aria-label={`Catering events, ${title}`}>
        <div role="row" className="grid grid-cols-7 border-b border-border bg-crema/60 text-xs uppercase tracking-wide text-bean">
          {WEEKDAYS.map((d) => (
            <div key={d} role="columnheader" className="px-2 py-2">
              {d}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {cells.map((key, i) => {
            const evs = key ? (byDate.get(key) ?? []) : [];
            return (
              <div key={i} role="gridcell" className={cn("min-h-28 border-b border-r border-border p-1.5 [&:nth-child(7n)]:border-r-0", !key && "bg-crema/30", key === today && "bg-sunrise-soft/40")}>
                {key ? <p className={cn("mb-1 text-xs", key === today ? "font-bold text-terracotta-deep" : "text-bean")}>{Number(key.slice(8))}</p> : null}
                <ul className="grid gap-1">
                  {evs.map((e) => (
                    <li key={e.key}>
                      <Link href={`/admin/catering/${e.oppId}`} className="block rounded bg-ube-soft px-1.5 py-1 text-xs text-ube hover:bg-crema">
                        <span className="block truncate font-medium">{e.label}</span>
                        <span className="inline-flex items-center gap-1">
                          <Users className="size-3" aria-hidden />
                          {e.headcount}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </div>

      <section aria-labelledby="agenda" className="mt-6 md:mt-8">
        <h2 id="agenda" className="mb-3 text-xl font-semibold md:text-lg">
          Agenda
        </h2>
        {events.length === 0 ? (
          <EmptyState title="No events this month" body="Won opportunities and confirmed catering orders appear here." />
        ) : (
          <ul className="grid gap-2">
            {events.map((e) => (
              <li key={e.key}>
                <Link href={`/admin/catering/${e.oppId}`} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-surface p-3 text-sm hover:bg-crema/40">
                  <span>
                    <span className="font-medium">{e.label}</span>
                    <span className="block text-xs text-bean">
                      {new Intl.DateTimeFormat("en-PH", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${e.date}T00:00:00Z`))} · {e.ref}
                    </span>
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 text-xs text-bean">
                      <Users className="size-3" aria-hidden />
                      {e.headcount} guests
                    </span>
                    <Badge tone={STATUS_TONE[e.status] ?? "neutral"}>{e.status.replace("_", " ")}</Badge>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
