import Link from "next/link";
import { requireArea } from "@/lib/auth";
import { PageHeader, EmptyState, Stat } from "@/components/ui/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Select, Label } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { stockStatus } from "@/lib/domain/inventory";
import { formatManila } from "@/lib/domain/money";
import { getMovements, getStock, listItems, resolveBranch, MOVEMENT_REASONS, REASON_LABEL } from "@/lib/server/inventory";
import { BranchPicker } from "@/components/inventory/branch-picker";
import { AdjustForm } from "@/components/inventory/adjust-form";

const fmt = (n: number) => n.toLocaleString("en-PH", { maximumFractionDigits: 3 });
const TONE = { ok: "success", low: "warning", negative: "danger" } as const;
const LABEL = { ok: "OK", low: "Low", negative: "Negative" } as const;

type SP = { branch?: string; q?: string; low?: string; reason?: string };

export default async function InventoryPage({ searchParams }: { searchParams: Promise<SP> }) {
  const user = await requireArea("inventory");
  const sp = await searchParams;
  const { branches, branch, pickable } = await resolveBranch(user, sp.branch);
  const reason = MOVEMENT_REASONS.find((r) => r === sp.reason);
  const [stock, movements, items] = await Promise.all([getStock(branch.id), getMovements(branch.id, reason), listItems()]);

  const rows = stock.map((s) => ({ ...s, status: stockStatus(s.qty, s.reorderPoint) }));
  const q = sp.q?.trim().toLowerCase();
  const shown = rows.filter((r) => (!q || r.name.toLowerCase().includes(q) || r.sku.toLowerCase().includes(q)) && (sp.low !== "1" || r.status !== "ok"));
  const lowCount = rows.filter((r) => r.status === "low").length;
  const negCount = rows.filter((r) => r.status === "negative").length;

  return (
    <>
      <PageHeader
        title="Inventory"
        description={`${branch.name} (${branch.code}). Stock can go negative when sales run ahead of deliveries; it shows here so it can be fixed.`}
        actions={pickable ? <BranchPicker branches={branches} current={branch.code} /> : undefined}
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Stat label="Items tracked" value={String(rows.length)} />
        <Stat label="Low or at reorder point" value={String(lowCount)} tone={lowCount ? "down" : undefined} />
        <Stat label="Negative" value={String(negCount)} tone={negCount ? "down" : undefined} hint={negCount ? "Count or receive stock to correct" : undefined} />
      </div>

      <form method="get" className="mb-3 flex flex-wrap items-end gap-3">
        {pickable ? <input type="hidden" name="branch" value={branch.code} /> : null}
        <div className="grid gap-1">
          <Label htmlFor="stock-q" className="text-xs text-bean">
            Search
          </Label>
          <Input id="stock-q" name="q" defaultValue={sp.q} placeholder="Name or SKU" className="w-56" />
        </div>
        <label className="flex h-10 items-center gap-2 text-sm">
          <input type="checkbox" name="low" value="1" defaultChecked={sp.low === "1"} className="size-4 accent-primary" />
          Low only
        </label>
        <Button type="submit" variant="outline">
          Filter
        </Button>
        {sp.q || sp.low ? (
          <Button asChild variant="link">
            <Link href={pickable ? `?branch=${branch.code}` : "?"}>Clear</Link>
          </Button>
        ) : null}
      </form>

      {shown.length === 0 ? (
        <EmptyState title="Nothing matches" body={rows.length ? "Try a different search, or clear the low-only filter." : "This branch has no stock recorded yet. Receive a purchase order or transfer to get started."} />
      ) : (
        <Table>
          <THead>
            <TR>
              <TH>Item</TH>
              <TH>Category</TH>
              <TH className="text-right">On hand</TH>
              <TH className="text-right">Reorder point</TH>
              <TH>Status</TH>
            </TR>
          </THead>
          <TBody>
            {shown.map((r) => (
              <TR key={r.itemId}>
                <TD>
                  <span className="font-medium">{r.name}</span> <span className="text-xs text-bean">{r.sku}</span>
                </TD>
                <TD className="text-bean">{r.category}</TD>
                <TD className={`text-right tabular-nums ${r.status === "negative" ? "font-semibold text-danger" : ""}`}>
                  {fmt(r.qty)} {r.unit}
                </TD>
                <TD className="text-right tabular-nums text-bean">
                  {fmt(r.reorderPoint)} {r.unit}
                </TD>
                <TD>
                  <Badge tone={TONE[r.status]}>{LABEL[r.status]}</Badge>
                </TD>
              </TR>
            ))}
          </TBody>
        </Table>
      )}

      <Card className="mt-8">
        <CardHeader>
          <CardTitle>Record waste or an adjustment</CardTitle>
          <CardDescription>Updates the on-hand quantity for {branch.code} and adds a line to the movements log.</CardDescription>
        </CardHeader>
        <CardContent>
          <AdjustForm branchId={branch.id} items={items.map((i) => ({ id: i.id, name: i.name, unit: i.unit }))} />
        </CardContent>
      </Card>

      <section className="mt-8" aria-labelledby="mv-h">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <h2 id="mv-h" className="text-xl font-semibold">
            Movements
          </h2>
          <form method="get" className="flex items-end gap-2">
            {pickable ? <input type="hidden" name="branch" value={branch.code} /> : null}
            {sp.q ? <input type="hidden" name="q" value={sp.q} /> : null}
            {sp.low ? <input type="hidden" name="low" value={sp.low} /> : null}
            <div className="grid gap-1">
              <Label htmlFor="mv-reason" className="text-xs text-bean">
                Reason
              </Label>
              <Select id="mv-reason" name="reason" defaultValue={reason ?? ""} className="w-48">
                <option value="">All reasons</option>
                {MOVEMENT_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {REASON_LABEL[r]}
                  </option>
                ))}
              </Select>
            </div>
            <Button type="submit" variant="outline">
              Apply
            </Button>
          </form>
        </div>
        {movements.length === 0 ? (
          <EmptyState title="No movements yet" body="Sales, deliveries, transfers, waste and counts show up here." />
        ) : (
          <Table>
            <THead>
              <TR>
                <TH>When</TH>
                <TH>Item</TH>
                <TH>Reason</TH>
                <TH className="text-right">Change</TH>
                <TH>By</TH>
              </TR>
            </THead>
            <TBody>
              {movements.map((m) => (
                <TR key={m.id}>
                  <TD className="whitespace-nowrap text-bean">{formatManila(m.createdAt)}</TD>
                  <TD>{m.item}</TD>
                  <TD>
                    <Badge tone={m.reason === "waste" ? "warning" : "neutral"}>{REASON_LABEL[m.reason] ?? m.reason}</Badge>
                  </TD>
                  <TD className={`text-right tabular-nums ${m.qtyDelta < 0 ? "text-danger" : "text-leaf"}`}>
                    {m.qtyDelta > 0 ? "+" : ""}
                    {fmt(m.qtyDelta)} {m.unit}
                  </TD>
                  <TD className="text-bean">{m.user ?? "System"}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        )}
        <p className="mt-2 text-xs text-bean">Showing the latest 100.</p>
      </section>
    </>
  );
}
