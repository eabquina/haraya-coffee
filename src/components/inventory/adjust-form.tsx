"use client";

import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/input";
import { adjustStockAction } from "@/app/admin/(app)/inventory/actions";

export function AdjustForm({ branchId, items }: { branchId: number; items: { id: number; name: string; unit: string }[] }) {
  const [pending, start] = React.useTransition();
  const [reason, setReason] = React.useState<"waste" | "count_adjust">("waste");
  const [itemId, setItemId] = React.useState("");
  const [qty, setQty] = React.useState("");
  const [note, setNote] = React.useState("");
  const item = items.find((i) => String(i.id) === itemId);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const n = Number(qty);
    if (!itemId || !Number.isFinite(n) || n === 0) return toast.error("Pick an item and enter a quantity.");
    start(async () => {
      const r = await adjustStockAction({ branchId, itemId: Number(itemId), reason, qty: n, note: note.trim() || undefined });
      if (r.ok) {
        toast.success(r.message ?? "Stock updated.");
        setQty("");
        setNote("");
      } else toast.error(r.error);
    });
  }

  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
      <Field label="Type" htmlFor="adj-reason">
        <Select id="adj-reason" value={reason} onChange={(e) => setReason(e.target.value as "waste" | "count_adjust")}>
          <option value="waste">Waste (removes stock)</option>
          <option value="count_adjust">Manual adjustment (+ or −)</option>
        </Select>
      </Field>
      <Field label="Item" htmlFor="adj-item">
        <Select id="adj-item" value={itemId} onChange={(e) => setItemId(e.target.value)}>
          <option value="">Choose item…</option>
          {items.map((i) => (
            <option key={i.id} value={i.id}>
              {i.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label={`Quantity${item ? ` (${item.unit})` : ""}`} htmlFor="adj-qty" hint={reason === "waste" ? "Enter the amount thrown away." : "Negative takes stock off."}>
        <Input id="adj-qty" inputMode="decimal" value={qty} onChange={(e) => setQty(e.target.value)} />
      </Field>
      <Field label="Note (optional)" htmlFor="adj-note">
        <Input id="adj-note" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Record"}
      </Button>
    </form>
  );
}
