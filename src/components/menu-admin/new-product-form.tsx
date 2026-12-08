"use client";

import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { createProductAction } from "@/app/admin/(app)/menu/actions";

export function NewProductForm({ categories }: { categories: { id: number; name: string }[] }) {
  const [pending, start] = React.useTransition();
  const [open, setOpen] = React.useState(false);
  const [f, setF] = React.useState({ categoryId: String(categories[0]?.id ?? ""), name: "", description: "", price: "" });

  if (!open)
    return (
      <Button variant="outline" onClick={() => setOpen(true)}>
        Add a product
      </Button>
    );
  return (
    <form
      className="grid gap-3 rounded-lg border border-border bg-surface p-4 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await createProductAction({ ...f, categoryId: Number(f.categoryId) });
          if (r.ok) {
            toast.success(r.message);
            setF({ ...f, name: "", description: "", price: "" });
            setOpen(false);
          } else toast.error(r.error);
        });
      }}
    >
      <Field label="Category" htmlFor="np-cat" hint="The product picture starts from this category's style.">
        <Select id="np-cat" value={f.categoryId} onChange={(e) => setF({ ...f, categoryId: e.target.value })}>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Base price (₱)" htmlFor="np-price">
        <Input id="np-price" inputMode="decimal" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} />
      </Field>
      <Field label="Name" htmlFor="np-name">
        <Input id="np-name" maxLength={80} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
      </Field>
      <Field label="Description" htmlFor="np-desc">
        <Textarea id="np-desc" maxLength={300} className="min-h-10" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
      </Field>
      <div className="flex gap-2 sm:col-span-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Adding…" : "Add product"}
        </Button>
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
