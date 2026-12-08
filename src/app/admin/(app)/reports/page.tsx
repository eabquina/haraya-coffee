import type { Metadata } from "next";
import { Download } from "lucide-react";
import { requireArea } from "@/lib/auth";
import { formatManila, formatPeso } from "@/lib/domain/money";
import { discounts, hourlyHeat, paymentMethods, productMix, resolveRange, resolveScope, salesByDay, voids, type HourCell, type Scope } from "@/lib/server/reports";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/input";
import { EmptyState, PageHeader, Stat } from "@/components/ui/states";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";

export const metadata: Metadata = { title: "Reports" };

type Props = { searchParams: Promise<{ from?: string; to?: string; branch?: string }> };

const METHOD_LABEL: Record<string, string> = { cash: "Cash", card: "Card", gcash: "GCash", online_demo: "Online (demo)" };
const KIND_LABEL: Record<string, string> = { senior: "Senior citizen", pwd: "Person with disability" };
const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const int = (n: number) => n.toLocaleString("en-US");

function Section({ id, title, description, csv, children }: { id: string; title: string; description?: string; csv?: string; children: React.ReactNode }) {
  return (
    <Card id={id} className="scroll-mt-4">
      <CardHeader className="flex-row flex-wrap items-start justify-between gap-3">
        <div>
          <CardTitle>{title}</CardTitle>
          {description ? <CardDescription>{description}</CardDescription> : null}
        </div>
        {csv ? (
          <Button asChild variant="outline" size="sm">
            <a href={csv} download>
              <Download aria-hidden /> Download CSV
            </a>
          </Button>
        ) : null}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function Heat({ cells }: { cells: HourCell[] }) {
  if (cells.length === 0) return <EmptyState title="No orders in this range" />;
  const hours = Array.from(new Set(cells.map((c) => c.hour))).sort((a, b) => a - b);
  const lo = hours[0], hi = hours[hours.length - 1];
  const range = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
  const by = new Map(cells.map((c) => [`${c.dow}-${c.hour}`, c]));
  const max = Math.max(...cells.map((c) => c.orders));
  const label = (h: number) => `${h % 12 === 0 ? 12 : h % 12}${h < 12 ? "a" : "p"}`;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] border-separate border-spacing-1 text-xs">
        <caption className="sr-only">Orders by weekday and hour, Manila time</caption>
        <thead>
          <tr>
            <th scope="col" className="w-10" />
            {range.map((h) => (
              <th key={h} scope="col" className="font-medium text-bean">
                {label(h)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {DOW.map((name, dow) => (
            <tr key={name}>
              <th scope="row" className="pr-1 text-left font-medium text-bean">
                {name}
              </th>
              {range.map((h) => {
                const c = by.get(`${dow}-${h}`);
                const v = c?.orders ?? 0;
                return (
                  <td key={h} className="relative h-8 rounded text-center tabular-nums text-roast" title={`${name} ${label(h)}: ${v} orders${c ? `, ${formatPeso(c.net)} net` : ""}`}>
                    <span aria-hidden className="absolute inset-0 rounded bg-sunrise" style={{ opacity: v ? 0.12 + 0.88 * (v / max) : 0 }} />
                    <span className="relative">{v || ""}</span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default async function ReportsPage({ searchParams }: Props) {
  const user = await requireArea("reports");
  const sp = await searchParams;
  const scope: Scope = await resolveScope(user, sp.branch);
  const range = resolveRange(sp.from, sp.to);
  const [days, products, payments, disc, heat, voidRows] = await Promise.all([
    salesByDay(scope, range),
    productMix(scope, range, 50),
    paymentMethods(scope, range),
    discounts(scope, range),
    hourlyHeat(scope, range),
    voids(scope, range, 100),
  ]);

  const qs = new URLSearchParams({ from: range.from, to: range.to });
  if (scope.branchCode && !scope.locked) qs.set("branch", scope.branchCode);
  const csv = (name: string) => `/api/exports/${name}?${qs.toString()}`;

  const sum = days.reduce((a, d) => ({ orders: a.orders + d.orders, gross: a.gross + d.gross, discounts: a.discounts + d.discounts, vat: a.vat + d.vat, net: a.net + d.net, total: a.total + d.total }), { orders: 0, gross: 0, discounts: 0, vat: 0, net: 0, total: 0 });
  const payTotal = payments.reduce((a, p) => a + p.amount, 0);
  const sections = [["sales", "Sales"], ["products", "Products"], ["payments", "Payments"], ["discounts", "Discounts"], ["hours", "Hours"], ["voids", "Voids"]];

  return (
    <>
      <PageHeader title="Reports" description={`${scope.branchName} · ${range.from} to ${range.to} · Manila time`} actions={<Button asChild variant="outline"><a href={csv("orders")} download><Download aria-hidden /> All orders CSV</a></Button>} />

      <form className="mb-4 flex flex-wrap items-end gap-3 rounded-lg border border-border bg-surface p-4" aria-label="Report filters">
        <Field label="From" htmlFor="from">
          <Input id="from" type="date" name="from" defaultValue={range.from} className="w-40" />
        </Field>
        <Field label="To" htmlFor="to">
          <Input id="to" type="date" name="to" defaultValue={range.to} className="w-40" />
        </Field>
        {scope.locked ? null : (
          <Field label="Branch" htmlFor="branch">
            <Select id="branch" name="branch" defaultValue={scope.branchCode ?? ""} className="w-52">
              <option value="">All branches</option>
              {scope.branches.map((b) => (
                <option key={b.id} value={b.code}>
                  {b.name}
                </option>
              ))}
            </Select>
          </Field>
        )}
        <Button type="submit">Apply</Button>
      </form>

      <nav aria-label="Report sections" className="mb-4 flex flex-wrap gap-2 text-sm">
        {sections.map(([id, label]) => (
          <a key={id} href={`#${id}`} className="rounded-full border border-border bg-surface px-3 py-1 hover:bg-crema">
            {label}
          </a>
        ))}
      </nav>

      <div className="mb-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Net sales" value={formatPeso(sum.net)} hint="Excludes VAT" />
        <Stat label="Orders" value={int(sum.orders)} />
        <Stat label="Average ticket" value={formatPeso(sum.orders ? Math.round(sum.net / sum.orders) : 0)} />
        <Stat label="Collected" value={formatPeso(sum.total)} hint="Includes VAT" />
      </div>

      <div className="grid gap-4">
        <Section id="sales" title="Sales summary by day" description="Gross is subtotal plus delivery fees. Net is the amount collected less VAT." csv={csv("sales")}>
          {days.length === 0 ? (
            <EmptyState title="No sales in this range" body="Try a wider date range or another branch." />
          ) : (
            <Table>
              <THead>
                <TR>
                  <TH>Date</TH>
                  <TH className="text-right">Orders</TH>
                  <TH className="text-right">Gross</TH>
                  <TH className="text-right">Discounts</TH>
                  <TH className="text-right">VAT</TH>
                  <TH className="text-right">Net</TH>
                </TR>
              </THead>
              <TBody>
                {days.map((d) => (
                  <TR key={d.day}>
                    <TD className="whitespace-nowrap tabular-nums">{d.day}</TD>
                    <TD className="text-right tabular-nums">{int(d.orders)}</TD>
                    <TD className="text-right tabular-nums">{formatPeso(d.gross)}</TD>
                    <TD className="text-right tabular-nums">{formatPeso(d.discounts)}</TD>
                    <TD className="text-right tabular-nums">{formatPeso(d.vat)}</TD>
                    <TD className="text-right font-medium tabular-nums">{formatPeso(d.net)}</TD>
                  </TR>
                ))}
                <TR className="bg-crema/60 font-medium">
                  <TD>Total</TD>
                  <TD className="text-right tabular-nums">{int(sum.orders)}</TD>
                  <TD className="text-right tabular-nums">{formatPeso(sum.gross)}</TD>
                  <TD className="text-right tabular-nums">{formatPeso(sum.discounts)}</TD>
                  <TD className="text-right tabular-nums">{formatPeso(sum.vat)}</TD>
                  <TD className="text-right tabular-nums">{formatPeso(sum.net)}</TD>
                </TR>
              </TBody>
            </Table>
          )}
        </Section>

        <Section id="products" title="Product mix" description="Top 50 by sales. The CSV has every product." csv={csv("products")}>
          {products.length === 0 ? (
            <EmptyState title="Nothing sold in this range" />
          ) : (
            <Table>
              <THead>
                <TR>
                  <TH>Product</TH>
                  <TH className="text-right">Qty</TH>
                  <TH className="text-right">Sales</TH>
                  <TH className="text-right">Share</TH>
                </TR>
              </THead>
              <TBody>
                {products.map((p) => (
                  <TR key={p.name}>
                    <TD>{p.name}</TD>
                    <TD className="text-right tabular-nums">{int(p.qty)}</TD>
                    <TD className="text-right tabular-nums">{formatPeso(p.sales)}</TD>
                    <TD className="text-right tabular-nums">{(p.share * 100).toFixed(1)}%</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          )}
        </Section>

        <Section id="payments" title="Payment methods" csv={csv("payments")}>
          {payments.length === 0 ? (
            <EmptyState title="No payments in this range" />
          ) : (
            <Table>
              <THead>
                <TR>
                  <TH>Method</TH>
                  <TH className="text-right">Payments</TH>
                  <TH className="text-right">Amount</TH>
                  <TH className="text-right">Share</TH>
                </TR>
              </THead>
              <TBody>
                {payments.map((p) => (
                  <TR key={p.method}>
                    <TD>{METHOD_LABEL[p.method] ?? p.method}</TD>
                    <TD className="text-right tabular-nums">{int(p.count)}</TD>
                    <TD className="text-right tabular-nums">{formatPeso(p.amount)}</TD>
                    <TD className="text-right tabular-nums">{payTotal ? ((p.amount / payTotal) * 100).toFixed(1) : "0.0"}%</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          )}
        </Section>

        <Section id="discounts" title="Senior and PWD discounts" description="Only the last four digits of each ID are shown." csv={csv("discounts")}>
          {disc.summary.length === 0 ? (
            <EmptyState title="No statutory discounts in this range" />
          ) : (
            <div className="grid gap-4">
              <Table>
                <THead>
                  <TR>
                    <TH>Type</TH>
                    <TH className="text-right">Orders</TH>
                    <TH className="text-right">Discount given</TH>
                  </TR>
                </THead>
                <TBody>
                  {disc.summary.map((s) => (
                    <TR key={s.kind}>
                      <TD>{KIND_LABEL[s.kind] ?? s.kind}</TD>
                      <TD className="text-right tabular-nums">{int(s.count)}</TD>
                      <TD className="text-right tabular-nums">{formatPeso(s.amount)}</TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
              <Table>
                <THead>
                  <TR>
                    <TH>Latest orders</TH>
                    <TH>Branch</TH>
                    <TH>When</TH>
                    <TH>Type</TH>
                    <TH>ID</TH>
                    <TH className="text-right">Discount</TH>
                  </TR>
                </THead>
                <TBody>
                  {disc.recent.map((x) => (
                    <TR key={`${x.orderNumber}-${x.idLast4}-${x.amount}`}>
                      <TD className="tabular-nums">{x.orderNumber}</TD>
                      <TD>{x.branch}</TD>
                      <TD className="whitespace-nowrap">{formatManila(x.placedAt)}</TD>
                      <TD>{KIND_LABEL[x.kind] ?? x.kind}</TD>
                      <TD className="tabular-nums">•••• {x.idLast4}</TD>
                      <TD className="text-right tabular-nums">{formatPeso(x.amount)}</TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            </div>
          )}
        </Section>

        <Section id="hours" title="Busy hours" description="Orders by weekday and hour. Darker means busier." csv={csv("hourly")}>
          <Heat cells={heat} />
        </Section>

        <Section id="voids" title="Voided orders" description={voidRows.length === 100 ? "Latest 100. The CSV has all of them." : undefined} csv={csv("voids")}>
          {voidRows.length === 0 ? (
            <EmptyState title="No voids in this range" />
          ) : (
            <Table>
              <THead>
                <TR>
                  <TH>Order</TH>
                  <TH>Branch</TH>
                  <TH>Rung by</TH>
                  <TH>Reason</TH>
                  <TH className="text-right">Total</TH>
                </TR>
              </THead>
              <TBody>
                {voidRows.map((v) => (
                  <TR key={v.number}>
                    <TD className="tabular-nums">
                      {v.number}
                      <span className="block text-xs text-bean">{formatManila(v.voidedAt ?? v.placedAt)}</span>
                    </TD>
                    <TD>{v.branch}</TD>
                    <TD>{v.by}</TD>
                    <TD>{v.reason || "No reason given"}</TD>
                    <TD className="text-right tabular-nums">{formatPeso(v.total)}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          )}
        </Section>
      </div>
    </>
  );
}
