"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Banknote, CreditCard, Minus, Plus, Smartphone, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/states";
import { ProductArt } from "@/components/brand/product-art";
import { formatPeso, parsePeso } from "@/lib/domain/money";
import { computeOrderTotals } from "@/lib/domain/order-totals";
import { unitPrice } from "@/lib/domain/pricing";
import type { MenuCategory, MenuProduct } from "@/lib/server/menu";
import { chargeAction } from "@/app/admin/(app)/pos/actions";
import { ProductDialog, type Choice } from "./product-dialog";
import { Receipt, type ReceiptData } from "./receipt";
import { cn } from "@/lib/utils";

type CartLine = { key: string; product: MenuProduct; variantId: number | null; modifierIds: number[]; qty: number };
type Method = "cash" | "card" | "gcash";

function lineUnit(l: CartLine) {
  const mods = l.product.groups.flatMap((g) => g.modifiers);
  return unitPrice({
    basePrice: l.product.price,
    variantDelta: l.product.variants.find((v) => v.id === l.variantId)?.priceDelta ?? 0,
    modifierDeltas: l.modifierIds.map((id) => mods.find((m) => m.id === id)?.priceDelta ?? 0),
  });
}
function lineModNames(l: CartLine) {
  const mods = l.product.groups.flatMap((g) => g.modifiers);
  return l.modifierIds.map((id) => mods.find((m) => m.id === id)?.name).filter((n): n is string => Boolean(n));
}

const QUICK_CASH = [10000, 20000, 50000, 100000];

export function PosTerminal({ branch, menu, cashierFirstName }: { branch: { id: number; name: string }; menu: MenuCategory[]; cashierFirstName: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [catId, setCatId] = useState<number | "all">("all");
  const [picked, setPicked] = useState<MenuProduct | null>(null);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [fulfillment, setFulfillment] = useState<"dine_in" | "takeout">("dine_in");
  const [method, setMethod] = useState<Method>("cash");
  const [tendered, setTendered] = useState("");
  const [disc, setDisc] = useState(false);
  const [kind, setKind] = useState<"senior" | "pwd">("senior");
  const [holder, setHolder] = useState("");
  const [idNo, setIdNo] = useState("");
  const [excluded, setExcluded] = useState<string[]>([]);
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);
  const [error, setError] = useState<string | null>(null);

  const lineTotals = cart.map((l) => lineUnit(l) * l.qty);
  const included = cart.map((l) => !excluded.includes(l.key));
  const eligible = disc ? lineTotals.reduce((s, t, i) => s + (included[i] ? t : 0), 0) : 0;
  const totals = computeOrderTotals({ lineTotals, statutoryEligible: eligible });
  const tenderedCents = parsePeso(tendered);
  const cashShort = method === "cash" && (tenderedCents === null || tenderedCents < totals.total);
  const change = method === "cash" && tenderedCents !== null && tenderedCents >= totals.total ? tenderedCents - totals.total : 0;
  const itemCount = cart.reduce((s, l) => s + l.qty, 0);

  const shown = useMemo(() => (catId === "all" ? menu : menu.filter((c) => c.id === catId)), [menu, catId]);

  function add(product: MenuProduct, c: Choice) {
    const key = `${product.id}:${c.variantId ?? 0}:${[...c.modifierIds].sort().join(",")}`;
    setCart((cur) => {
      const hit = cur.find((l) => l.key === key);
      if (hit) return cur.map((l) => (l.key === key ? { ...l, qty: Math.min(50, l.qty + c.qty) } : l));
      return [...cur, { key, product, variantId: c.variantId, modifierIds: c.modifierIds, qty: c.qty }];
    });
  }
  const setQty = (key: string, qty: number) => setCart((cur) => (qty <= 0 ? cur.filter((l) => l.key !== key) : cur.map((l) => (l.key === key ? { ...l, qty: Math.min(50, qty) } : l))));

  function reset() {
    setCart([]);
    setTendered("");
    setDisc(false);
    setHolder("");
    setIdNo("");
    setExcluded([]);
    setError(null);
    setReceipt(null);
  }

  function charge() {
    setError(null);
    const lineIndexes = included.flatMap((on, i) => (on ? [i] : []));
    start(async () => {
      const res = await chargeAction({
        branchId: branch.id,
        fulfillment,
        lines: cart.map((l) => ({ productId: l.product.id, variantId: l.variantId, modifierIds: l.modifierIds, qty: l.qty })),
        statutory: disc ? { kind, holderName: holder, idNumber: idNo, lineIndexes } : null,
        method,
        tendered: method === "cash" ? tendered : undefined,
      });
      if (!res.ok) {
        setError(res.error);
        toast.error(res.error);
        return;
      }
      const d = res.data;
      toast.success(`${d.number} paid · ${formatPeso(d.total)}`);
      setReceipt({
        number: d.number,
        branchName: branch.name,
        cashierFirstName,
        paidAt: d.paidAt,
        fulfillment,
        method: d.method,
        tendered: d.tendered,
        change: d.change,
        totals: d.totals,
        discountLabel: disc ? `${kind === "senior" ? "Senior Citizen" : "PWD"} discount` : null,
        lines: cart.map((l, i) => ({ qty: l.qty, name: l.product.name, variant: l.product.variants.find((v) => v.id === l.variantId)?.name ?? null, modifiers: lineModNames(l), lineTotal: lineTotals[i] })),
      });
      setCart([]);
      router.refresh();
    });
  }

  if (receipt) return <Receipt data={receipt} onClose={reset} />;

  return (
    <div className="no-print grid gap-4 lg:grid-cols-[minmax(0,1fr)_23rem]">
      <section aria-label="Menu" className="min-w-0">
        <div className="mb-3 flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Categories">
          {[{ id: "all" as const, name: "All" }, ...menu.map((c) => ({ id: c.id, name: c.name }))].map((c) => (
            <button
              key={c.id}
              role="tab"
              aria-selected={catId === c.id}
              onClick={() => setCatId(c.id)}
              className={cn("min-h-10 shrink-0 rounded-full border px-4 text-sm font-medium", catId === c.id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-surface hover:bg-crema")}
            >
              {c.name}
            </button>
          ))}
        </div>
        {shown.length === 0 ? (
          <EmptyState title="Nothing on the menu here" body="No drinks or food are marked available at this branch." />
        ) : (
          shown.map((c) => (
            <div key={c.id} className="mb-5">
              {catId === "all" ? <h2 className="mb-2 text-base font-semibold">{c.name}</h2> : null}
              <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-4">
                {c.products.map((p) => (
                  <li key={p.id}>
                    <button onClick={() => setPicked(p)} className="flex h-full w-full flex-col gap-1.5 rounded-lg border border-border bg-surface p-2.5 text-left transition-colors hover:border-primary hover:bg-crema/50">
                      <ProductArt art={p.art} label={p.name} className="aspect-[4/3] w-full rounded-md bg-crema" />
                      <span className="text-sm font-medium leading-tight">{p.name}</span>
                      <span className="mt-auto text-sm tabular-nums text-bean">{p.variants.length > 0 ? "from " : ""}{formatPeso(p.price)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
      </section>

      <aside id="cart" aria-label="Current order" className="h-fit rounded-lg border border-border bg-surface p-4 lg:sticky lg:top-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Order{itemCount > 0 ? ` · ${itemCount}` : ""}</h2>
          <div className="flex rounded-md border border-border p-0.5 text-xs" role="radiogroup" aria-label="Order type">
            {(["dine_in", "takeout"] as const).map((f) => (
              <button key={f} role="radio" aria-checked={fulfillment === f} onClick={() => setFulfillment(f)} className={cn("rounded px-2.5 py-1.5 font-medium", fulfillment === f ? "bg-primary text-primary-foreground" : "text-bean")}>
                {f === "dine_in" ? "Dine in" : "Takeout"}
              </button>
            ))}
          </div>
        </div>

        {cart.length === 0 ? (
          <p className="rounded-md bg-crema/60 px-3 py-6 text-center text-sm text-bean">Tap an item to start an order.</p>
        ) : (
          <ul className="divide-y divide-border">
            {cart.map((l, i) => (
              <li key={l.key} className="py-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 text-sm">
                    <p className="font-medium leading-tight">{l.product.name}</p>
                    <p className="text-xs text-bean">{[l.product.variants.find((v) => v.id === l.variantId)?.name, ...lineModNames(l)].filter(Boolean).join(" · ")}</p>
                  </div>
                  <p className="text-sm tabular-nums">{formatPeso(lineTotals[i])}</p>
                </div>
                <div className="mt-1.5 flex items-center gap-1">
                  <Button variant="outline" size="sm" aria-label={`Fewer ${l.product.name}`} onClick={() => setQty(l.key, l.qty - 1)}>
                    {l.qty === 1 ? <Trash2 /> : <Minus />}
                  </Button>
                  <span className="w-8 text-center text-sm tabular-nums">{l.qty}</span>
                  <Button variant="outline" size="sm" aria-label={`More ${l.product.name}`} onClick={() => setQty(l.key, l.qty + 1)}>
                    <Plus />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}

        {cart.length > 0 ? (
          <div className="mt-3 grid gap-3 border-t border-border pt-3">
            <div>
              <label className="flex min-h-9 items-center gap-2 text-sm font-medium">
                <input type="checkbox" checked={disc} onChange={(e) => setDisc(e.target.checked)} className="size-4 accent-primary" />
                Senior Citizen / PWD discount
              </label>
              {disc ? (
                <div className="mt-2 grid gap-2 rounded-md bg-crema/60 p-3">
                  <Field label="Type" htmlFor="d-kind">
                    <Select id="d-kind" value={kind} onChange={(e) => setKind(e.target.value as "senior" | "pwd")}>
                      <option value="senior">Senior Citizen</option>
                      <option value="pwd">PWD</option>
                    </Select>
                  </Field>
                  <Field label="Cardholder name" htmlFor="d-name">
                    <Input id="d-name" value={holder} onChange={(e) => setHolder(e.target.value)} autoComplete="off" />
                  </Field>
                  <Field label="ID number" htmlFor="d-id" hint="Only the last 4 characters are kept.">
                    <Input id="d-id" value={idNo} onChange={(e) => setIdNo(e.target.value)} autoComplete="off" />
                  </Field>
                  <fieldset>
                    <legend className="mb-1 text-sm font-medium">Applies to</legend>
                    {cart.map((l) => (
                      <label key={l.key} className="flex min-h-8 items-center gap-2 text-sm">
                        <input type="checkbox" className="size-4 accent-primary" checked={!excluded.includes(l.key)} onChange={(e) => setExcluded((x) => (e.target.checked ? x.filter((k) => k !== l.key) : [...x, l.key]))} />
                        {l.qty} × {l.product.name}
                      </label>
                    ))}
                  </fieldset>
                </div>
              ) : null}
            </div>

            <dl className="grid gap-0.5 text-sm tabular-nums">
              <div className="flex justify-between"><dt className="text-bean">Subtotal</dt><dd>{formatPeso(totals.subtotal)}</dd></div>
              {totals.discountTotal > 0 ? <div className="flex justify-between text-leaf"><dt>Discount</dt><dd>-{formatPeso(totals.discountTotal)}</dd></div> : null}
              <div className="flex justify-between font-display text-xl font-semibold"><dt>Total</dt><dd aria-live="polite">{formatPeso(totals.total)}</dd></div>
            </dl>

            <div role="radiogroup" aria-label="Payment method" className="grid grid-cols-3 gap-2">
              {([["cash", "Cash", Banknote], ["card", "Card", CreditCard], ["gcash", "GCash", Smartphone]] as const).map(([m, label, Icon]) => (
                <button key={m} role="radio" aria-checked={method === m} onClick={() => setMethod(m)} className={cn("flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-md border text-xs font-medium", method === m ? "border-primary bg-sunrise-soft" : "border-border hover:bg-crema")}>
                  <Icon className="size-4" aria-hidden />
                  {label}
                </button>
              ))}
            </div>

            {method === "cash" ? (
              <div className="grid gap-2">
                <Field label="Cash tendered" htmlFor="tendered">
                  <Input id="tendered" inputMode="decimal" value={tendered} onChange={(e) => setTendered(e.target.value)} placeholder="0.00" />
                </Field>
                <div className="flex flex-wrap gap-1.5">
                  <Button variant="outline" size="sm" onClick={() => setTendered((totals.total / 100).toFixed(2))}>Exact</Button>
                  {QUICK_CASH.map((q) => (
                    <Button key={q} variant="outline" size="sm" onClick={() => setTendered(String(q / 100))}>{formatPeso(q).replace(".00", "")}</Button>
                  ))}
                </div>
                <p className={cn("text-sm tabular-nums", cashShort ? "text-warning" : "font-medium text-leaf")} aria-live="polite">
                  {tendered === "" ? "Enter the cash received." : cashShort ? "Tendered is less than the total." : `Change ${formatPeso(change)}`}
                </p>
              </div>
            ) : null}

            {error ? <p role="alert" className="rounded-md bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p> : null}
            <Button size="xl" onClick={charge} disabled={pending || cashShort}>
              {pending ? "Charging…" : `Charge ${formatPeso(totals.total)}`}
            </Button>
          </div>
        ) : null}
      </aside>

      <ProductDialog product={picked} onClose={() => setPicked(null)} onAdd={add} />

      {cart.length > 0 ? (
        <a href="#cart" className="fixed inset-x-4 bottom-4 z-30 flex min-h-12 items-center justify-between rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground shadow-lg lg:hidden">
          <span>View order · {itemCount}</span>
          <span className="tabular-nums">{formatPeso(totals.total)}</span>
        </a>
      ) : null}
    </div>
  );
}
