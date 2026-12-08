"use client";

import { useMemo, useState } from "react";
import { Dialog } from "radix-ui";
import { Minus, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProductArt } from "@/components/brand/product-art";
import { formatPeso } from "@/lib/domain/money";
import { unitPrice, validateModifierSelection } from "@/lib/domain/pricing";
import type { MenuProduct } from "@/lib/server/menu";
import { cn } from "@/lib/utils";

export type Choice = { variantId: number | null; modifierIds: number[]; qty: number };

export function ProductDialog({ product, onClose, onAdd }: { product: MenuProduct | null; onClose: () => void; onAdd: (p: MenuProduct, c: Choice) => void }) {
  return (
    <Dialog.Root open={product !== null} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-roast/50" />
        <Dialog.Content className="fixed inset-x-0 bottom-0 z-50 max-h-[92dvh] overflow-y-auto rounded-t-xl border border-border bg-paper p-5 shadow-lg sm:inset-auto sm:left-1/2 sm:top-1/2 sm:w-[28rem] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xl">
          {product ? <Body key={product.id} product={product} onClose={onClose} onAdd={onAdd} /> : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Body({ product, onClose, onAdd }: { product: MenuProduct; onClose: () => void; onAdd: (p: MenuProduct, c: Choice) => void }) {
  const [variantId, setVariantId] = useState<number | null>(product.variants[0]?.id ?? null);
  const [mods, setMods] = useState<number[]>(() =>
    // pre-select the first option of groups that require exactly one choice
    product.groups.filter((g) => g.minSelect >= 1 && g.maxSelect === 1 && g.modifiers[0]).map((g) => g.modifiers[0].id),
  );
  const [qty, setQty] = useState(1);

  const errors = useMemo(
    () => validateModifierSelection(product.groups.map((g) => ({ id: g.id, name: g.name, minSelect: g.minSelect, maxSelect: g.maxSelect, modifierIds: g.modifiers.map((m) => m.id) })), mods),
    [product.groups, mods],
  );
  const allMods = product.groups.flatMap((g) => g.modifiers);
  const unit = unitPrice({
    basePrice: product.price,
    variantDelta: product.variants.find((v) => v.id === variantId)?.priceDelta ?? 0,
    modifierDeltas: mods.map((id) => allMods.find((m) => m.id === id)?.priceDelta ?? 0),
  });

  function toggle(groupId: number, id: number) {
    const g = product.groups.find((x) => x.id === groupId)!;
    const inGroup = g.modifiers.map((m) => m.id);
    setMods((cur) => {
      if (cur.includes(id)) return g.minSelect >= 1 && g.maxSelect === 1 ? cur : cur.filter((x) => x !== id);
      if (g.maxSelect === 1) return [...cur.filter((x) => !inGroup.includes(x)), id];
      if (cur.filter((x) => inGroup.includes(x)).length >= g.maxSelect) return cur;
      return [...cur, id];
    });
  }

  const chip = (on: boolean) =>
    cn("flex min-h-11 items-center justify-between gap-2 rounded-md border px-3 py-2 text-left text-sm", on ? "border-primary bg-sunrise-soft font-medium" : "border-border bg-surface hover:bg-crema");

  return (
    <>
      <div className="flex items-start gap-3">
        <ProductArt art={product.art} label={product.name} className="size-16 shrink-0 rounded-md bg-crema" />
        <div className="min-w-0 flex-1">
          <Dialog.Title className="text-lg font-semibold leading-tight">{product.name}</Dialog.Title>
          <Dialog.Description className="mt-1 line-clamp-2 text-sm text-bean">{product.description}</Dialog.Description>
        </div>
        <Dialog.Close asChild>
          <Button variant="ghost" size="icon" aria-label="Close" className="-mr-2 -mt-2">
            <X />
          </Button>
        </Dialog.Close>
      </div>

      {product.variants.length > 0 ? (
        <fieldset className="mt-4">
          <legend className="mb-1.5 text-sm font-medium">Size / option</legend>
          <div className="grid grid-cols-2 gap-2">
            {product.variants.map((v) => (
              <button key={v.id} type="button" role="radio" aria-checked={variantId === v.id} onClick={() => setVariantId(v.id)} className={chip(variantId === v.id)}>
                <span>{v.name}</span>
                {v.priceDelta !== 0 ? <span className="text-xs tabular-nums text-bean">{v.priceDelta > 0 ? "+" : ""}{formatPeso(v.priceDelta)}</span> : null}
              </button>
            ))}
          </div>
        </fieldset>
      ) : null}

      {product.groups.map((g) => (
        <fieldset key={g.id} className="mt-4">
          <legend className="mb-1.5 text-sm font-medium">
            {g.name} <span className="font-normal text-bean">{g.minSelect > 0 ? `· choose ${g.minSelect === g.maxSelect ? g.minSelect : `${g.minSelect}–${g.maxSelect}`}` : `· optional, up to ${g.maxSelect}`}</span>
          </legend>
          <div className="grid grid-cols-2 gap-2">
            {g.modifiers.map((m) => {
              const on = mods.includes(m.id);
              return (
                <button key={m.id} type="button" role={g.maxSelect === 1 ? "radio" : "checkbox"} aria-checked={on} onClick={() => toggle(g.id, m.id)} className={chip(on)}>
                  <span>{m.name}</span>
                  {m.priceDelta !== 0 ? <span className="text-xs tabular-nums text-bean">+{formatPeso(m.priceDelta)}</span> : null}
                </button>
              );
            })}
          </div>
        </fieldset>
      ))}

      {errors.length > 0 ? (
        <p role="status" className="mt-3 text-xs text-warning">
          {errors[0]}
        </p>
      ) : null}

      <div className="mt-5 flex items-center gap-3">
        <div className="flex items-center rounded-md border border-border bg-surface">
          <Button variant="ghost" size="icon" aria-label="Fewer" onClick={() => setQty((q) => Math.max(1, q - 1))}>
            <Minus />
          </Button>
          <span className="w-8 text-center tabular-nums" aria-live="polite">
            {qty}
          </span>
          <Button variant="ghost" size="icon" aria-label="More" onClick={() => setQty((q) => Math.min(50, q + 1))}>
            <Plus />
          </Button>
        </div>
        <Button
          size="lg"
          className="flex-1"
          disabled={errors.length > 0}
          onClick={() => {
            onAdd(product, { variantId, modifierIds: mods, qty });
            onClose();
          }}
        >
          Add · {formatPeso(unit * qty)}
        </Button>
      </div>
    </>
  );
}
