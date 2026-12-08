"use client";

import * as React from "react";
import { toast } from "sonner";
import { ProductArt } from "@/components/brand/product-art";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/input";
import { formatPeso } from "@/lib/domain/money";
import type { ArtSpec } from "@/db/schema";
import { setAvailabilityAction, setPriceOverrideAction, updateProductAction } from "@/app/admin/(app)/menu/actions";

export type ProductRowData = {
  id: number;
  name: string;
  description: string;
  basePrice: number;
  art: ArtSpec;
  isActive: boolean;
  available: boolean;
  priceOverride: number | null;
  variants: { id: number; name: string; priceDelta: number }[];
  groups: { id: number; name: string }[];
};

const pesoInput = (c: number | null) => (c === null ? "" : (c / 100).toFixed(c % 100 === 0 ? 0 : 2));

export function ProductRow({ p, branchId, branchCode, canToggle, canEdit }: { p: ProductRowData; branchId: number; branchCode: string; canToggle: boolean; canEdit: boolean }) {
  const [pending, start] = React.useTransition();
  const [override, setOverride] = React.useState(pesoInput(p.priceOverride));
  const [editing, setEditing] = React.useState(false);
  const [form, setForm] = React.useState({ name: p.name, description: p.description, price: pesoInput(p.basePrice), isActive: p.isActive });

  const run = (fn: () => Promise<{ ok: boolean; message?: string; error?: string }>) =>
    start(async () => {
      const r = await fn();
      if (r.ok) toast.success(r.message ?? "Saved.");
      else toast.error(r.error ?? "That didn't save.");
    });

  return (
    <li className="grid gap-3 rounded-lg border border-border bg-surface p-4">
      <div className="flex gap-4">
        <ProductArt art={p.art} className="size-16 shrink-0" label={p.name} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-semibold">{p.name}</h3>
            {!p.isActive ? <Badge tone="neutral">Inactive</Badge> : null}
            <Badge tone={p.available ? "success" : "danger"}>{p.available ? `On the ${branchCode} menu` : `Off the ${branchCode} menu`}</Badge>
          </div>
          <p className="mt-1 text-sm text-bean">{p.description}</p>
          <p className="mt-2 text-sm">
            <span className="font-medium tabular-nums">{formatPeso(p.basePrice)}</span> <span className="text-bean">base</span>
            {p.priceOverride !== null ? (
              <>
                {" · "}
                <span className="font-medium tabular-nums text-terracotta-deep">{formatPeso(p.priceOverride)}</span> <span className="text-bean">at {branchCode}</span>
              </>
            ) : null}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {p.variants.map((v) => (
              <Badge key={v.id} tone="neutral">
                {v.name}
                {v.priceDelta ? ` ${v.priceDelta > 0 ? "+" : "−"}${formatPeso(Math.abs(v.priceDelta))}` : ""}
              </Badge>
            ))}
            {p.groups.map((g) => (
              <Badge key={g.id} tone="ube">
                {g.name}
              </Badge>
            ))}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-3 border-t border-border pt-3">
        {canToggle ? (
          <>
            <Button size="sm" variant={p.available ? "outline" : "leaf"} disabled={pending} onClick={() => run(() => setAvailabilityAction(branchId, p.id, !p.available))}>
              {p.available ? "Mark unavailable" : "Make available"}
            </Button>
            <form
              className="flex items-end gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                run(() => setPriceOverrideAction(branchId, p.id, override));
              }}
            >
              <Field label={`${branchCode} price override`} htmlFor={`ov-${p.id}`}>
                <Input id={`ov-${p.id}`} inputMode="decimal" placeholder="Base price" value={override} onChange={(e) => setOverride(e.target.value)} className="h-8 w-32" />
              </Field>
              <Button size="sm" type="submit" variant="outline" disabled={pending}>
                Save price
              </Button>
            </form>
          </>
        ) : null}
        {canEdit ? (
          <Button size="sm" variant="ghost" className="ml-auto" aria-expanded={editing} onClick={() => setEditing((v) => !v)}>
            {editing ? "Close editor" : "Edit product"}
          </Button>
        ) : null}
      </div>

      {editing ? (
        <form
          className="grid gap-3 rounded-md bg-crema/50 p-3 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            run(async () => {
              const r = await updateProductAction(p.id, form);
              if (r.ok) setEditing(false);
              return r;
            });
          }}
        >
          <Field label="Name" htmlFor={`n-${p.id}`}>
            <Input id={`n-${p.id}`} value={form.name} maxLength={80} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </Field>
          <Field label="Base price (₱)" htmlFor={`b-${p.id}`}>
            <Input id={`b-${p.id}`} inputMode="decimal" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
          </Field>
          <div className="sm:col-span-2">
            <Field label="Description" htmlFor={`d-${p.id}`}>
              <Textarea id={`d-${p.id}`} value={form.description} maxLength={300} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </Field>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="size-4 accent-primary" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
            Active (inactive products disappear from every menu)
          </label>
          <div className="flex justify-end sm:col-span-2">
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : "Save product"}
            </Button>
          </div>
        </form>
      ) : null}
    </li>
  );
}
