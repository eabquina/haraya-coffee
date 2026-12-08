import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Check, Printer } from "lucide-react";
import { getPublicOrder } from "@/lib/server/online-orders";
import { AutoRefresh } from "@/components/site/auto-refresh";
import { PrintButton } from "@/components/site/print-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FICTION_NOTICE } from "@/components/brand/logo";
import { formatManila, formatPeso } from "@/lib/domain/money";
import { cn } from "@/lib/utils";

export async function generateMetadata({ params }: { params: Promise<{ number: string }> }): Promise<Metadata> {
  const { number } = await params;
  return { title: `Order ${number.toUpperCase()}`, robots: { index: false } };
}

const STEPS = [
  { key: "paid", label: "Received" },
  { key: "preparing", label: "Preparing" },
  { key: "ready", label: "Ready" },
  { key: "completed", label: "Picked up" },
] as const;

export default async function OrderPage({ params }: { params: Promise<{ number: string }> }) {
  const { number } = await params;
  const order = await getPublicOrder(decodeURIComponent(number));
  if (!order) notFound();
  const voided = order.status === "voided";
  const stepIndex = STEPS.findIndex((s) => s.key === order.status);
  const done = order.status === "completed" || voided;
  const lastLabel = order.fulfillment === "delivery" ? "Delivered" : "Picked up";

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <AutoRefresh ms={5000} active={!done} />
      <div className="no-print">
        <p className="text-sm text-bean">Order {order.number}</p>
        <h1 className="mt-1 text-4xl font-semibold">
          {voided ? "This order was cancelled" : order.status === "ready" ? `It's ready, ${order.firstName}!` : order.status === "completed" ? "Enjoy, and thank you!" : `Thanks, ${order.firstName} — we're on it.`}
        </h1>
        <p className="mt-2 text-bean">
          {order.fulfillment === "pickup" && order.pickupAt
            ? <>Pick-up at <strong className="text-roast">{order.branchName}</strong>, {formatManila(order.pickupAt, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}.</>
            : <>Delivery from <strong className="text-roast">{order.branchName}</strong>.</>}{" "}
          This page updates on its own.
        </p>

        {voided ? (
          <div role="status" className="mt-6 rounded-lg bg-danger-soft p-4 text-sm text-danger">The café cancelled this order. In a real store you would be refunded in full; call {order.branchPhone} with any questions.</div>
        ) : (
          <ol aria-label="Order progress" className="mt-8 grid grid-cols-4 gap-2" aria-live="polite">
            {STEPS.map((s, i) => {
              const reached = i <= stepIndex;
              const current = i === stepIndex;
              return (
                <li key={s.key} className="grid justify-items-center gap-2 text-center" aria-current={current ? "step" : undefined}>
                  <span className={cn("grid size-10 place-items-center rounded-full border-2", reached ? "border-leaf bg-leaf text-paper" : "border-line bg-surface text-bean", current && !done && "ring-4 ring-leaf-soft")}>
                    {reached ? <Check className="size-5" aria-hidden /> : <span className="text-sm">{i + 1}</span>}
                  </span>
                  <span className={cn("text-xs sm:text-sm", reached ? "font-medium text-roast" : "text-bean")}>{s.key === "completed" ? lastLabel : s.label}</span>
                </li>
              );
            })}
          </ol>
        )}
      </div>

      <section aria-labelledby="receipt-h" className="mt-10 rounded-lg border border-border bg-surface p-5 print:border-0">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="receipt-h" className="text-xl font-semibold">Receipt</h2>
            <p className="text-sm text-bean">{order.branchName} · {order.branchAddress}</p>
            <p className="text-sm text-bean">Placed {formatManila(order.placedAt, { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })}</p>
          </div>
          <div className="flex items-center gap-2">
            <Badge tone={voided ? "danger" : order.status === "completed" ? "neutral" : "success"}>{voided ? "Cancelled" : order.paymentMethod === "online_demo" ? "Paid online (demo)" : "Paid"}</Badge>
            <PrintButton className="no-print"><Printer className="size-4" aria-hidden /> Print</PrintButton>
          </div>
        </div>
        <ul className="mt-4 divide-y divide-border text-sm">
          {order.lines.map((l, i) => (
            <li key={i} className="flex justify-between gap-3 py-2">
              <span>
                {l.qty} × {l.name}
                <span className="block text-bean">{[l.variant, ...(l.modifiers ?? []).map((m) => m.name)].filter(Boolean).join(" · ")}</span>
              </span>
              <span className="tabular-nums">{formatPeso(l.lineTotal)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-3 grid gap-1 border-t border-border pt-3 text-sm">
          <Row label="Subtotal" value={order.subtotal} />
          {order.discountTotal ? <Row label="Discount" value={-order.discountTotal} /> : null}
          {order.deliveryFee ? <Row label="Delivery" value={order.deliveryFee} /> : null}
          <Row label="VATable sales" value={order.vatable} muted />
          <Row label="VAT (12%)" value={order.vat} muted />
          {order.vatExempt ? <Row label="VAT-exempt sales" value={order.vatExempt} muted /> : null}
          <div className="mt-1 flex justify-between border-t border-border pt-2 text-base font-semibold"><dt>Total</dt><dd className="tabular-nums">{formatPeso(order.total)}</dd></div>
        </dl>
        <p className="mt-4 rounded-md bg-crema p-3 text-center text-sm font-medium">Demo receipt — not an official receipt.</p>
        <p className="mt-2 text-center text-xs text-bean">{FICTION_NOTICE}</p>
      </section>

      <div className="no-print mt-8 flex flex-wrap gap-3">
        <Button asChild variant="secondary"><Link href="/menu">Order something else</Link></Button>
        <Button asChild variant="ghost"><Link href="/locations">Café hours &amp; directions</Link></Button>
      </div>
    </div>
  );
}

function Row({ label, value, muted }: { label: string; value: number; muted?: boolean }) {
  return (
    <div className={cn("flex justify-between", muted && "text-bean")}>
      <dt>{label}</dt>
      <dd className="tabular-nums">{formatPeso(value)}</dd>
    </div>
  );
}
