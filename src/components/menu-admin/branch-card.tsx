"use client";

import * as React from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { updateBranchAction } from "@/app/admin/(app)/branches/actions";

type B = { id: number; code: string; name: string; kind: string; city: string; address: string; phone: string; opensAt: string; closesAt: string; isOpen: boolean; acceptsOnline: boolean };

export function BranchCard({ b }: { b: B }) {
  const [pending, start] = React.useTransition();
  const [f, setF] = React.useState({ opensAt: b.opensAt, closesAt: b.closesAt, isOpen: b.isOpen, acceptsOnline: b.acceptsOnline });
  const dirty = f.opensAt !== b.opensAt || f.closesAt !== b.closesAt || f.isOpen !== b.isOpen || f.acceptsOnline !== b.acceptsOnline;
  const commissary = b.kind === "commissary";
  return (
    <li className="rounded-lg border border-border bg-surface p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-lg font-semibold">{b.name}</h2>
        <Badge tone="brand">{b.code}</Badge>
        <Badge tone={b.isOpen ? "success" : "danger"}>{b.isOpen ? "Open" : "Closed"}</Badge>
        <Badge tone={b.acceptsOnline ? "info" : "neutral"}>{b.acceptsOnline ? "Online orders on" : "No online orders"}</Badge>
      </div>
      <p className="mt-1 text-sm text-bean">
        {b.address}, {b.city} · {b.phone}
      </p>
      <form
        className="mt-4 grid gap-3 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const r = await updateBranchAction(b.id, f);
            if (r.ok) toast.success(r.message ?? "Saved.");
            else toast.error(r.error);
          });
        }}
      >
        <Field label="Opens" htmlFor={`o-${b.id}`}>
          <Input id={`o-${b.id}`} type="time" required value={f.opensAt} onChange={(e) => setF({ ...f, opensAt: e.target.value })} />
        </Field>
        <Field label="Closes" htmlFor={`c-${b.id}`}>
          <Input id={`c-${b.id}`} type="time" required value={f.closesAt} onChange={(e) => setF({ ...f, closesAt: e.target.value })} />
        </Field>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="size-4 accent-primary" checked={f.isOpen} onChange={(e) => setF({ ...f, isOpen: e.target.checked })} />
          Open for trading
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="size-4 accent-primary" checked={f.acceptsOnline} disabled={commissary} onChange={(e) => setF({ ...f, acceptsOnline: e.target.checked })} />
          Accepts online orders{commissary ? " (commissary: never)" : ""}
        </label>
        <div className="sm:col-span-2">
          <Button type="submit" disabled={pending || !dirty}>
            {pending ? "Saving…" : "Save changes"}
          </Button>
        </div>
      </form>
    </li>
  );
}
