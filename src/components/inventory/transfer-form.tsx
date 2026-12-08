"use client";

import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Select } from "@/components/ui/input";
import { createTransferAction } from "@/app/admin/(app)/inventory/actions";
import { LineRows, blankLine, type ItemOption } from "./line-rows";

export function TransferForm({ branches, defaultFromId, defaultToId, items }: { branches: { id: number; code: string; name: string }[]; defaultFromId: number; defaultToId: number; items: ItemOption[] }) {
  const [pending, start] = React.useTransition();
  const [from, setFrom] = React.useState(String(defaultFromId));
  const [to, setTo] = React.useState(String(defaultToId));
  const [lines, setLines] = React.useState([blankLine()]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = lines.filter((l) => l.itemId || l.qty).map((l) => ({ itemId: Number(l.itemId), qty: Number(l.qty) }));
    if (from === to) return toast.error("Pick two different branches.");
    if (parsed.length === 0 || parsed.some((l) => !l.itemId || !(l.qty > 0))) return toast.error("Each line needs an item and a quantity above zero.");
    start(async () => {
      const r = await createTransferAction({ fromBranchId: Number(from), toBranchId: Number(to), lines: parsed });
      if (r.ok) {
        toast.success(r.message ?? "Transfer requested.");
        setLines([blankLine()]);
      } else toast.error(r.error);
    });
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="From" htmlFor="tr-from">
          <Select id="tr-from" value={from} onChange={(e) => setFrom(e.target.value)}>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.code} · {b.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="To" htmlFor="tr-to">
          <Select id="tr-to" value={to} onChange={(e) => setTo(e.target.value)}>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.code} · {b.name}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <LineRows items={items} lines={lines} setLines={setLines} />
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Request transfer"}
        </Button>
      </div>
    </form>
  );
}
