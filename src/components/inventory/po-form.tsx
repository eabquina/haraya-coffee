"use client";

import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Select } from "@/components/ui/input";
import { createPurchaseOrderAction } from "@/app/admin/(app)/inventory/actions";
import { LineRows, blankLine, type ItemOption } from "./line-rows";

export function PurchaseOrderForm({ branches, defaultBranchId, suppliers, items }: { branches: { id: number; code: string; name: string }[]; defaultBranchId: number; suppliers: { id: number; name: string }[]; items: ItemOption[] }) {
  const [pending, start] = React.useTransition();
  const [branchId, setBranchId] = React.useState(String(defaultBranchId));
  const [supplierId, setSupplierId] = React.useState("");
  const [lines, setLines] = React.useState([blankLine()]);

  function submit(send: boolean) {
    const filled = lines.filter((l) => l.itemId || l.qty);
    const parsed = filled.map((l) => ({ itemId: Number(l.itemId), qty: Number(l.qty), unitCostCentavos: Math.round(Number(l.cost || 0) * 100 * 10000) / 10000 }));
    if (!supplierId) return toast.error("Pick a supplier.");
    if (parsed.length === 0 || parsed.some((l) => !l.itemId || !(l.qty > 0) || !(l.unitCostCentavos >= 0))) return toast.error("Each line needs an item, a quantity above zero and a unit cost.");
    start(async () => {
      const r = await createPurchaseOrderAction({ branchId: Number(branchId), supplierId: Number(supplierId), send, lines: parsed });
      if (r.ok) {
        toast.success(r.message ?? "Purchase order created.");
        setLines([blankLine()]);
        setSupplierId("");
      } else toast.error(r.error);
    });
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit(true);
      }}
      className="grid gap-4"
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Deliver to" htmlFor="po-branch">
          <Select id="po-branch" value={branchId} onChange={(e) => setBranchId(e.target.value)} disabled={branches.length === 1}>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.code} · {b.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Supplier" htmlFor="po-supplier">
          <Select id="po-supplier" value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
            <option value="">Choose supplier…</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <LineRows items={items} lines={lines} setLines={setLines} withCost />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Create and send"}
        </Button>
        <Button type="button" variant="outline" disabled={pending} onClick={() => submit(false)}>
          Save as draft
        </Button>
      </div>
    </form>
  );
}
