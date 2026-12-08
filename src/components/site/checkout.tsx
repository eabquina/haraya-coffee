"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { cart, useCart } from "@/lib/cart/store";
import { ProductArt } from "@/components/brand/product-art";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/states";
import { formatPeso } from "@/lib/domain/money";

type Branch = { code: string; name: string; city: string; opensAt: string; closesAt: string; acceptsOnline: boolean };
const DELIVERY_FEE = 7900;
const DELIVERY_MIN = 50000;

/** Manila calendar date (YYYY-MM-DD) and minutes-since-midnight for an instant. */
function manilaParts(d: Date) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(d).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, minutes: Number(p.hour) * 60 + Number(p.minute) };
}
const toMin = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

/** Pick-up slots every 15 minutes within café hours, at least 20 minutes from now, today and the next two days. */
function pickupSlots(branch: Branch, now = new Date()) {
  const out: { day: string; label: string; slots: string[] }[] = [];
  for (let i = 0; i < 3; i++) {
    const { date } = manilaParts(new Date(now.getTime() + i * 86_400_000));
    const nowM = i === 0 ? manilaParts(now).minutes + 20 : 0;
    const slots: string[] = [];
    for (let m = toMin(branch.opensAt); m < toMin(branch.closesAt); m += 15) if (m >= nowM) slots.push(hhmm(m));
    if (slots.length) out.push({ day: date, label: i === 0 ? "Today" : i === 1 ? "Tomorrow" : new Date(`${date}T12:00:00+08:00`).toLocaleDateString("en-PH", { weekday: "long", month: "short", day: "numeric", timeZone: "Asia/Manila" }), slots });
  }
  return out;
}

export function Checkout({ branches }: { branches: Branch[] }) {
  const router = useRouter();
  const { branchCode, lines } = useCart();
  const branch = branches.find((b) => b.code === branchCode) ?? branches[0];
  const [mode, setMode] = useState<"pickup" | "delivery">("pickup");
  const days = useMemo(() => pickupSlots(branch), [branch]);
  const [day, setDay] = useState<string>("");
  const [slot, setSlot] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const activeDay = days.find((d) => d.day === day) ?? days[0];
  const activeSlot = activeDay?.slots.includes(slot) ? slot : activeDay?.slots[0];

  const subtotal = lines.reduce((s, l) => s + l.unitPrice * l.qty, 0);
  const fee = mode === "delivery" ? DELIVERY_FEE : 0;
  const count = lines.reduce((s, l) => s + l.qty, 0);

  if (lines.length === 0) {
    return (
      <EmptyState
        icon={<ShoppingBag className="size-8" aria-hidden />}
        title="Your bag is empty"
        body="Add a drink, a plate or a bag of beans, then come back here to pick a time."
        action={<Button asChild><Link href="/menu">Browse the menu</Link></Button>}
      />
    );
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const base = {
      branchCode: branch.code,
      customer: { name: String(f.get("name") ?? ""), phone: String(f.get("phone") ?? ""), email: String(f.get("email") ?? "") },
      notes: String(f.get("notes") ?? "") || undefined,
      lines: lines.map((l) => ({ productId: l.productId, variantId: l.variantId, modifierIds: l.modifierIds, qty: l.qty })),
      payment: { method: "online_demo" as const },
    };
    const body =
      mode === "pickup"
        ? { ...base, fulfillment: "pickup", pickupAt: `${activeDay?.day}T${activeSlot}:00+08:00` }
        : { ...base, fulfillment: "delivery", delivery: { address: String(f.get("address") ?? ""), city: String(f.get("city") ?? "") } };
    setBusy(true);
    setErrors([]);
    try {
      const res = await fetch("/api/orders", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const json = await res.json();
      if (res.status === 201) {
        cart.clear();
        toast.success(`Order ${json.number} placed`);
        router.push(`/order/${json.number}`);
        return;
      }
      setErrors(json.issues?.length ? json.issues : [json.error ?? "Something went wrong."]);
    } catch {
      setErrors(["We couldn't reach the café. Check your connection and try again."]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-8 lg:grid-cols-[1.3fr_1fr]">
      <div className="grid content-start gap-6">
        <section aria-labelledby="bag-h" className="rounded-lg border border-border bg-surface">
          <div className="flex items-center justify-between border-b border-border p-4">
            <h2 id="bag-h" className="text-xl font-semibold">Your bag · {count} {count === 1 ? "item" : "items"}</h2>
            <Link href={`/menu?branch=${branch.code}`} className="text-sm font-medium text-terracotta-deep underline-offset-4 hover:underline">Add more</Link>
          </div>
          <ul className="divide-y divide-border">
            {lines.map((l) => (
              <li key={l.key} className="flex gap-3 p-4">
                <div className="grid size-16 shrink-0 place-items-center rounded-md bg-crema"><ProductArt art={l.art} className="size-12" /></div>
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{l.name}</p>
                  <p className="text-sm text-bean">{[l.variantName, ...l.modifierNames].filter(Boolean).join(" · ") || "Regular"}</p>
                  <div className="mt-2 flex items-center gap-2">
                    <div className="flex items-center rounded-full border border-border">
                      <Button type="button" variant="ghost" size="icon" className="size-8" onClick={() => cart.setQty(l.key, l.qty - 1)} aria-label={`One fewer ${l.name}`}><Minus className="size-3.5" /></Button>
                      <span className="w-6 text-center text-sm tabular-nums">{l.qty}</span>
                      <Button type="button" variant="ghost" size="icon" className="size-8" onClick={() => cart.setQty(l.key, l.qty + 1)} aria-label={`One more ${l.name}`}><Plus className="size-3.5" /></Button>
                    </div>
                    <Button type="button" variant="ghost" size="sm" onClick={() => cart.setQty(l.key, 0)} aria-label={`Remove ${l.name}`}><Trash2 className="size-4" /></Button>
                  </div>
                </div>
                <p className="shrink-0 text-sm font-medium tabular-nums">{formatPeso(l.unitPrice * l.qty)}</p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="how-h" className="grid gap-4 rounded-lg border border-border bg-surface p-4">
          <h2 id="how-h" className="text-xl font-semibold">How would you like it?</h2>
          <p className="text-sm text-bean">Ordering from <strong className="text-roast">{branch.name}</strong>, {branch.city} · open {branch.opensAt}–{branch.closesAt}. <Link href="/locations" className="underline">Change café</Link></p>
          <div role="radiogroup" aria-label="Fulfilment" className="grid grid-cols-2 gap-2">
            {(["pickup", "delivery"] as const).map((m) => (
              <label key={m} className="flex cursor-pointer flex-col rounded-md border border-border px-3 py-2 has-[:checked]:border-primary has-[:checked]:bg-sunrise-soft">
                <span className="flex items-center gap-2 font-medium">
                  <input type="radio" name="mode" value={m} checked={mode === m} onChange={() => setMode(m)} className="accent-[var(--primary)]" />
                  {m === "pickup" ? "Pick up" : "Delivery"}
                </span>
                <span className="pl-6 text-xs text-bean">{m === "pickup" ? "Free · ready at the bar" : `₱79 · within ${branch.city}`}</span>
              </label>
            ))}
          </div>
          {mode === "pickup" ? (
            days.length ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Day" htmlFor="pickup-day">
                  <Select id="pickup-day" value={activeDay?.day} onChange={(e) => setDay(e.target.value)}>
                    {days.map((d) => <option key={d.day} value={d.day}>{d.label}</option>)}
                  </Select>
                </Field>
                <Field label="Time (Philippine time)" htmlFor="pickup-time" hint="At least 15 minutes from now.">
                  <Select id="pickup-time" value={activeSlot} onChange={(e) => setSlot(e.target.value)}>
                    {activeDay?.slots.map((s) => <option key={s} value={s}>{s}</option>)}
                  </Select>
                </Field>
              </div>
            ) : (
              <p className="text-sm text-danger">No pick-up times left at this café. Try another café.</p>
            )
          ) : (
            <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
              <Field label="Delivery address" htmlFor="address"><Input id="address" name="address" required minLength={8} autoComplete="street-address" placeholder="Unit, building, street" /></Field>
              <Field label="City" htmlFor="city" hint={`We deliver within ${branch.city}.`}><Input id="city" name="city" required defaultValue={branch.city} autoComplete="address-level2" /></Field>
              {subtotal < DELIVERY_MIN ? <p className="text-sm text-warning sm:col-span-2">Delivery needs at least {formatPeso(DELIVERY_MIN)} in your bag — add {formatPeso(DELIVERY_MIN - subtotal)} more, or pick up instead.</p> : null}
            </div>
          )}
        </section>

        <section aria-labelledby="you-h" className="grid gap-3 rounded-lg border border-border bg-surface p-4 sm:grid-cols-2">
          <h2 id="you-h" className="text-xl font-semibold sm:col-span-2">Your details</h2>
          <Field label="Name" htmlFor="name"><Input id="name" name="name" required minLength={2} autoComplete="name" /></Field>
          <Field label="Mobile number" htmlFor="phone"><Input id="phone" name="phone" required minLength={7} inputMode="tel" autoComplete="tel" placeholder="0917 000 0000" /></Field>
          <Field label="Email (optional)" htmlFor="email"><Input id="email" name="email" type="email" autoComplete="email" /></Field>
          <Field label="Note for the barista (optional)" htmlFor="notes"><Textarea id="notes" name="notes" maxLength={280} rows={2} placeholder="Less ice, extra hot, no straw…" /></Field>
        </section>
      </div>

      <aside className="lg:sticky lg:top-24 lg:self-start">
        <div className="grid gap-3 rounded-lg border border-border bg-surface p-5">
          <h2 className="text-xl font-semibold">Summary</h2>
          <dl className="grid gap-1 text-sm">
            <div className="flex justify-between"><dt>Subtotal</dt><dd className="tabular-nums">{formatPeso(subtotal)}</dd></div>
            <div className="flex justify-between"><dt>{mode === "delivery" ? "Delivery" : "Pick-up"}</dt><dd className="tabular-nums">{fee ? formatPeso(fee) : "Free"}</dd></div>
            <div className="mt-2 flex justify-between border-t border-border pt-2 text-base font-semibold"><dt>Total</dt><dd className="tabular-nums">{formatPeso(subtotal + fee)}</dd></div>
          </dl>
          <p className="text-xs text-bean">Prices include 12% VAT. The café confirms the final total when you place the order.</p>
          <div className="rounded-md bg-info-soft p-3 text-sm text-info">
            <strong>Demo payment.</strong> This is a demo store for a fictional company: no card is charged and no real order is made.
          </div>
          {errors.length ? (
            <ul role="alert" className="grid gap-1 rounded-md bg-danger-soft p-3 text-sm text-danger">
              {errors.map((e) => <li key={e}>{e}</li>)}
            </ul>
          ) : null}
          <Button type="submit" size="lg" disabled={busy || (mode === "pickup" && !activeSlot)}>
            {busy ? "Placing order…" : `Place order · ${formatPeso(subtotal + fee)}`}
          </Button>
        </div>
      </aside>
    </form>
  );
}
