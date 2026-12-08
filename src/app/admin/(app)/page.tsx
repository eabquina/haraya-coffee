import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, CalendarHeart } from "lucide-react";
import { requireArea } from "@/lib/auth";
import { can } from "@/lib/rbac";
import { formatPeso } from "@/lib/domain/money";
import { dashboard, resolveScope } from "@/lib/server/reports";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { EmptyState, PageHeader, Stat } from "@/components/ui/states";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { BranchBarChart, HourBarChart, SalesAreaChart } from "@/components/charts/charts";

export const metadata: Metadata = { title: "Dashboard" };

type Props = { searchParams: Promise<{ branch?: string }> };

function compare(now: number, before: number, fmt: (n: number) => string): { hint: string; tone?: "up" | "down" } {
  if (before === 0) return { hint: now === 0 ? "No sales this weekday last week either" : "Nothing to compare with last week" };
  const pct = Math.round(((now - before) / before) * 100);
  return { hint: `${pct >= 0 ? "+" : ""}${pct}% vs same weekday last week (${fmt(before)})`, tone: pct >= 0 ? "up" : "down" };
}

export default async function DashboardPage({ searchParams }: Props) {
  const user = await requireArea("dashboard");
  const sp = await searchParams;
  const scope = await resolveScope(user, sp.branch);
  const d = await dashboard(scope);
  const pct = d.top.length ? Math.max(...d.top.map((t) => t.qty)) : 1;
  const fmtInt = (x: number) => x.toLocaleString("en-US");
  const sales = compare(d.now.net, d.lastWeek.net, formatPeso);
  const orders = compare(d.now.orders, d.lastWeek.orders, fmtInt);
  const avg = compare(d.now.avg, d.lastWeek.avg, formatPeso);
  const items = compare(d.now.items, d.lastWeek.items, fmtInt);

  return (
    <>
      <PageHeader
        title="Dashboard"
        description={`${scope.branchName} · today so far, Manila time`}
        actions={
          scope.locked ? null : (
            <form className="flex items-center gap-2" aria-label="Choose branch">
              <label htmlFor="branch" className="sr-only">
                Branch
              </label>
              <Select id="branch" name="branch" defaultValue={scope.branchCode ?? ""} className="w-52">
                <option value="">All branches</option>
                {scope.branches.map((b) => (
                  <option key={b.id} value={b.code}>
                    {b.name}
                  </option>
                ))}
              </Select>
              <Button type="submit" variant="outline">
                Apply
              </Button>
            </form>
          )
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Net sales today" value={formatPeso(d.now.net)} {...sales} />
        <Stat label="Orders" value={fmtInt(d.now.orders)} {...orders} />
        <Stat label="Average ticket" value={formatPeso(d.now.avg)} {...avg} />
        <Stat label="Items sold" value={fmtInt(d.now.items)} {...items} />
      </div>
      <p className="mt-2 text-xs text-bean">Net sales exclude VAT. Open and voided orders are not counted.</p>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Net sales, last 30 days</CardTitle>
            <CardDescription>One point per Manila day.</CardDescription>
          </CardHeader>
          <CardContent>
            <SalesAreaChart data={d.series} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Needs attention</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3">
            <div className="flex items-start gap-3 rounded-md bg-crema p-3">
              <AlertTriangle className={d.lowStock ? "mt-0.5 size-5 text-warning" : "mt-0.5 size-5 text-leaf"} aria-hidden />
              <div className="text-sm">
                <p className="font-medium">
                  {d.lowStock === 0 ? "No items at or below reorder point" : `${d.lowStock} stock ${d.lowStock === 1 ? "line is" : "lines are"} at or below reorder point`}
                </p>
                {can(user.role, "inventory") ? (
                  <Link href="/admin/inventory" className="text-primary underline-offset-4 hover:underline">
                    Open inventory
                  </Link>
                ) : null}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        {scope.branchId === null ? (
          <Card>
            <CardHeader>
              <CardTitle>Sales by branch, last 30 days</CardTitle>
            </CardHeader>
            <CardContent>{d.byBranch.length ? <BranchBarChart data={d.byBranch} /> : <EmptyState title="No sales yet" />}</CardContent>
          </Card>
        ) : null}

        <Card>
          <CardHeader>
            <CardTitle>Sales by hour today</CardTitle>
            <CardDescription>{d.now.orders === 0 ? "No orders yet today." : `${fmtInt(d.now.orders)} orders so far.`}</CardDescription>
          </CardHeader>
          <CardContent>
            <HourBarChart data={d.hours} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Top 8 products, last 30 days</CardTitle>
            <CardDescription>By cups and plates sold.</CardDescription>
          </CardHeader>
          <CardContent>
            {d.top.length === 0 ? (
              <EmptyState title="Nothing sold yet" />
            ) : (
              <ol className="grid gap-3">
                {d.top.map((p, i) => (
                  <li key={p.name} className="grid gap-1">
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="font-medium">
                        <span className="mr-2 tabular-nums text-bean">{i + 1}.</span>
                        {p.name}
                      </span>
                      <span className="tabular-nums text-bean">
                        {fmtInt(p.qty)} sold · {formatPeso(p.sales)}
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-crema" aria-hidden>
                      <div className="h-full rounded-full bg-terracotta-deep" style={{ width: `${Math.max(4, Math.round((p.qty / pct) * 100))}%` }} />
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-start justify-between gap-3">
            <div>
              <CardTitle>Catering in the next 14 days</CardTitle>
              <CardDescription>Confirmed orders and open inquiries with an event date.</CardDescription>
            </div>
            {can(user.role, "catering") ? (
              <Button asChild variant="outline" size="sm">
                <Link href="/admin/catering">Open catering</Link>
              </Button>
            ) : null}
          </CardHeader>
          <CardContent>
            {d.catering.length === 0 ? (
              <EmptyState title="No events coming up" body="Nothing is booked for the next two weeks." icon={<CalendarHeart className="size-8" aria-hidden />} />
            ) : (
              <Table>
                <THead>
                  <TR>
                    <TH>Date</TH>
                    <TH>Account</TH>
                    <TH className="text-right">Guests</TH>
                    <TH>Status</TH>
                  </TR>
                </THead>
                <TBody>
                  {d.catering.map((c) => (
                    <TR key={c.ref}>
                      <TD className="whitespace-nowrap tabular-nums">{c.eventDate}</TD>
                      <TD>
                        {c.account}
                        <span className="block text-xs text-bean">{c.ref}</span>
                      </TD>
                      <TD className="text-right tabular-nums">{c.headcount ?? "–"}</TD>
                      <TD>
                        <Badge tone={c.status === "confirmed" || c.status === "in_prep" ? "success" : "ube"}>{c.status.replace("_", " ")}</Badge>
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
