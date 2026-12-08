"use client";

import { useRef, useState } from "react";
import { Plus, Minus, X } from "lucide-react";
import { toast } from "sonner";
import type { MenuProduct } from "@/lib/server/menu";
import { ProductArt } from "@/components/brand/product-art";
import { Button } from "@/components/ui/button";
import { formatPeso } from "@/lib/domain/money";
import { cart } from "@/lib/cart/store";

type Props = { product: MenuProduct; branchCode: string; branchName: string };

function ensureBranch(branchCode: string, branchName: string) {
  const raw = typeof window !== "undefined" ? window.localStorage.getItem("haraya-cart-v1") : null;
  const current = raw ? (JSON.parse(raw) as { branchCode: string; lines: unknown[] }) : null;
  if (current && current.branchCode !== branchCode && current.lines.length > 0) {
    if (!window.confirm(`Your bag has items from another café. Start a new bag for ${branchName}?`)) return false;
  }
  cart.setBranch(branchCode);
  return true;
}

export function ProductCard({ product, branchCode, branchName }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const simple = product.variants.length === 0 && product.groups.length === 0;
  const [variantId, setVariantId] = useState<number | null>(product.variants[0]?.id ?? null);
  const [selected, setSelected] = useState<Record<number, number[]>>(() => defaults(product));
  const [qty, setQty] = useState(1);

  const variant = product.variants.find((v) => v.id === variantId) ?? null;
  const mods = product.groups.flatMap((g) => g.modifiers.filter((m) => (selected[g.id] ?? []).includes(m.id)));
  const unit = product.price + (variant?.priceDelta ?? 0) + mods.reduce((s, m) => s + m.priceDelta, 0);
  const groupErrors = product.groups
    .map((g) => {
      const n = (selected[g.id] ?? []).length;
      if (n < g.minSelect) return `Choose ${g.minSelect === 1 ? "one" : g.minSelect} for ${g.name.toLowerCase()}.`;
      if (n > g.maxSelect) return `Up to ${g.maxSelect} for ${g.name.toLowerCase()}.`;
      return null;
    })
    .filter(Boolean) as string[];

  function add() {
    if (groupErrors.length) {
      toast.error(groupErrors[0]);
      return;
    }
    if (!ensureBranch(branchCode, branchName)) return;
    cart.add({
      productId: product.id,
      variantId,
      modifierIds: mods.map((m) => m.id),
      qty,
      name: product.name,
      variantName: variant?.name ?? null,
      modifierNames: mods.map((m) => m.name),
      unitPrice: unit,
      art: product.art,
    });
    toast.success(`Added ${qty} × ${product.name} to your bag`);
    dialog.current?.close();
    setQty(1);
  }

  function toggle(groupId: number, modId: number, max: number) {
    setSelected((s) => {
      const cur = s[groupId] ?? [];
      if (cur.includes(modId)) return { ...s, [groupId]: cur.filter((x) => x !== modId) };
      if (max === 1) return { ...s, [groupId]: [modId] };
      if (cur.length >= max) return s;
      return { ...s, [groupId]: [...cur, modId] };
    });
  }

  return (
    <article className="group flex flex-col overflow-hidden rounded-lg border border-border bg-surface">
      <div className="grid aspect-[4/3] place-items-center bg-crema">
        <ProductArt art={product.art} className="h-4/5 w-auto transition-transform group-hover:-translate-y-1" />
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-lg font-semibold leading-snug">{product.name}</h3>
          <p className="shrink-0 font-medium">{formatPeso(product.price)}</p>
        </div>
        <p className="flex-1 text-sm text-bean">{product.description}</p>
        <Button
          className="mt-2 w-full"
          variant={simple ? "default" : "secondary"}
          onClick={() => (simple ? add() : dialog.current?.showModal())}
          aria-label={simple ? `Add ${product.name} to bag` : `Choose options for ${product.name}`}
        >
          {simple ? "Add to bag" : "Choose options"}
        </Button>
      </div>

      {!simple ? (
        <dialog
          ref={dialog}
          aria-labelledby={`p-${product.id}-title`}
          className="m-auto w-[min(100vw-1.5rem,32rem)] rounded-xl border border-border bg-paper p-0 text-roast shadow-xl backdrop:bg-roast/50"
        >
          <div className="flex max-h-[85vh] flex-col">
            <div className="flex items-center gap-3 border-b border-border p-4">
              <ProductArt art={product.art} className="size-14" />
              <div className="flex-1">
                <h3 id={`p-${product.id}-title`} className="text-lg font-semibold">{product.name}</h3>
                <p className="text-sm text-bean">{formatPeso(product.price)} base</p>
              </div>
              <Button variant="ghost" size="icon" onClick={() => dialog.current?.close()} aria-label="Close">
                <X className="size-4" />
              </Button>
            </div>
            <div className="grid gap-5 overflow-y-auto p-4">
              {product.variants.length ? (
                <fieldset className="grid gap-2">
                  <legend className="mb-1 text-sm font-semibold">Size</legend>
                  <div className="grid grid-cols-2 gap-2">
                    {product.variants.map((v) => (
                      <label key={v.id} className="flex cursor-pointer items-center justify-between gap-2 rounded-md border border-border bg-surface px-3 py-2 text-sm has-[:checked]:border-primary has-[:checked]:bg-sunrise-soft">
                        <span className="flex items-center gap-2">
                          <input type="radio" name={`v-${product.id}`} checked={variantId === v.id} onChange={() => setVariantId(v.id)} className="accent-[var(--primary)]" />
                          {v.name}
                        </span>
                        <span className="text-bean">{v.priceDelta ? `+${formatPeso(v.priceDelta)}` : ""}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              ) : null}
              {product.groups.map((g) => (
                <fieldset key={g.id} className="grid gap-2">
                  <legend className="mb-1 text-sm font-semibold">
                    {g.name}{" "}
                    <span className="font-normal text-bean">
                      {g.minSelect === 1 && g.maxSelect === 1 ? "· choose one" : g.minSelect > 0 ? `· choose ${g.minSelect}–${g.maxSelect}` : `· optional, up to ${g.maxSelect}`}
                    </span>
                  </legend>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {g.modifiers.map((m) => (
                      <label key={m.id} className="flex cursor-pointer items-center justify-between gap-2 rounded-md border border-border bg-surface px-3 py-2 text-sm has-[:checked]:border-primary has-[:checked]:bg-sunrise-soft">
                        <span className="flex items-center gap-2">
                          <input
                            type={g.maxSelect === 1 ? "radio" : "checkbox"}
                            name={`g-${product.id}-${g.id}`}
                            checked={(selected[g.id] ?? []).includes(m.id)}
                            onChange={() => toggle(g.id, m.id, g.maxSelect)}
                            className="accent-[var(--primary)]"
                          />
                          {m.name}
                        </span>
                        <span className="text-bean">{m.priceDelta ? `+${formatPeso(m.priceDelta)}` : ""}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              ))}
            </div>
            <div className="flex items-center gap-3 border-t border-border p-4">
              <div className="flex items-center rounded-full border border-border bg-surface">
                <Button variant="ghost" size="icon" onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="One fewer">
                  <Minus className="size-4" />
                </Button>
                <span className="w-8 text-center tabular-nums" aria-live="polite">{qty}</span>
                <Button variant="ghost" size="icon" onClick={() => setQty((q) => Math.min(50, q + 1))} aria-label="One more">
                  <Plus className="size-4" />
                </Button>
              </div>
              <Button className="flex-1" onClick={add}>
                Add · {formatPeso(unit * qty)}
              </Button>
            </div>
          </div>
        </dialog>
      ) : null}
    </article>
  );
}

function defaults(p: MenuProduct): Record<number, number[]> {
  const out: Record<number, number[]> = {};
  for (const g of p.groups) out[g.id] = g.minSelect > 0 && g.modifiers[0] ? [g.modifiers[0].id] : [];
  return out;
}
