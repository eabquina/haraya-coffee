"use client";

import { Printer, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatManila, formatPeso } from "@/lib/domain/money";
import type { OrderTotals } from "@/lib/domain/order-totals";

export type ReceiptData = {
  number: string;
  branchName: string;
  cashierFirstName: string;
  paidAt: string;
  fulfillment: "dine_in" | "takeout";
  method: "cash" | "card" | "gcash";
  tendered: number | null;
  change: number;
  totals: OrderTotals;
  discountLabel: string | null;
  lines: { qty: number; name: string; variant: string | null; modifiers: string[]; lineTotal: number }[];
};

const METHOD: Record<string, string> = { cash: "Cash", card: "Card", gcash: "GCash" };

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex justify-between gap-3 tabular-nums ${strong ? "text-base font-semibold" : ""}`}>
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
}

export function Receipt({ data, onClose }: { data: ReceiptData; onClose: () => void }) {
  const t = data.totals;
  return (
    <section aria-label="Receipt" className="print:fixed print:inset-0 print:z-50 print:overflow-auto print:bg-white print:p-4">
      <div className="no-print mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium text-leaf">Paid. Order {data.number}</p>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            <Printer /> Print
          </Button>
          <Button size="sm" onClick={onClose}>
            <X /> New order
          </Button>
        </div>
      </div>
      <div className="mx-auto w-full max-w-sm rounded-lg border border-border bg-paper p-5 font-mono text-xs leading-relaxed text-roast print:max-w-none print:border-0">
        <div className="text-center">
          <p className="font-display text-base font-semibold">Haraya Coffee Co.</p>
          <p>{data.branchName}</p>
          <p className="mt-1 font-semibold">Demo receipt — not an official receipt.</p>
        </div>
        <div className="my-3 border-t border-dashed border-bean/50 pt-2">
          <Row label="Order" value={data.number} strong />
          <Row label="Date" value={formatManila(data.paidAt)} />
          <Row label="Cashier" value={data.cashierFirstName} />
          <Row label="Type" value={data.fulfillment === "dine_in" ? "Dine in" : "Takeout"} />
        </div>
        <ul className="border-t border-dashed border-bean/50 py-2">
          {data.lines.map((l, i) => (
            <li key={i} className="mb-1">
              <div className="flex justify-between gap-3 tabular-nums">
                <span>
                  {l.qty} × {l.name}
                  {l.variant ? ` (${l.variant})` : ""}
                </span>
                <span>{formatPeso(l.lineTotal)}</span>
              </div>
              {l.modifiers.length > 0 ? <p className="pl-4 text-bean">{l.modifiers.join(", ")}</p> : null}
            </li>
          ))}
        </ul>
        <div className="border-t border-dashed border-bean/50 pt-2">
          <Row label="Subtotal" value={formatPeso(t.subtotal)} />
          {t.discountTotal > 0 ? <Row label={data.discountLabel ?? "Discount"} value={`-${formatPeso(t.discountTotal)}`} /> : null}
          <Row label="Total due" value={formatPeso(t.total)} strong />
        </div>
        <div className="mt-2 border-t border-dashed border-bean/50 pt-2">
          <Row label="VATable sales" value={formatPeso(t.vatable)} />
          <Row label="VAT (12%)" value={formatPeso(t.vat)} />
          <Row label="VAT-exempt sales" value={formatPeso(t.vatExempt)} />
          <Row label="Discount" value={formatPeso(t.discountTotal)} />
        </div>
        <div className="mt-2 border-t border-dashed border-bean/50 pt-2">
          <Row label={`Paid by ${METHOD[data.method]}`} value={formatPeso(t.total)} />
          {data.method === "cash" && data.tendered !== null ? (
            <>
              <Row label="Cash tendered" value={formatPeso(data.tendered)} />
              <Row label="Change" value={formatPeso(data.change)} strong />
            </>
          ) : null}
        </div>
        <p className="mt-3 text-center text-bean">Salamat! Haraya Coffee Co. is a fictional brand.</p>
      </div>
    </section>
  );
}
