import { Logo, FICTION_NOTICE } from "@/components/brand/logo";
import { formatManila, formatPeso } from "@/lib/domain/money";
import { DEMO_QUOTE_NOTICE, QUOTE_TERMS } from "./shared";

export type QuoteDocData = {
  q: {
    number: string;
    version: number;
    status: string;
    discountBps: number;
    serviceChargeBps: number;
    deliveryFee: number;
    subtotal: number;
    discountAmount: number;
    serviceCharge: number;
    vat: number;
    total: number;
    validUntil: string | null;
    notes: string | null;
    sentAt: Date | null;
    createdAt: Date;
  };
  opp: { reference: string; name: string; eventDate: string | null; headcount: number | null };
  account: { name: string; address: string | null; city: string };
  contact: { name: string; email: string } | null;
  lines: { id: number; description: string; qty: number; unitPrice: number; lineTotal: number }[];
};

export function QuoteDocument({ data }: { data: QuoteDocData }) {
  const { q, opp, account, contact, lines } = data;
  return (
    <article className="mx-auto w-full max-w-[210mm] rounded-lg border border-border bg-white p-6 text-roast sm:p-10 print:max-w-none print:rounded-none print:border-0 print:p-0">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
        <Logo />
        <div className="text-right text-sm">
          <p className="font-display text-2xl font-semibold">Quotation</p>
          <p className="font-medium">
            {q.number} <span className="text-bean">v{q.version}</span>
          </p>
          <p className="text-bean">Issued {formatManila(q.sentAt ?? q.createdAt, { timeStyle: undefined })}</p>
          {q.validUntil ? <p className="text-bean">Valid until {formatManila(`${q.validUntil}T00:00:00+08:00`, { timeStyle: undefined })}</p> : null}
        </div>
      </header>

      <section className="grid gap-4 border-b border-border py-5 text-sm sm:grid-cols-2">
        <div>
          <p className="text-xs uppercase tracking-wide text-bean">Prepared for</p>
          <p className="font-medium">{account.name}</p>
          {contact ? <p>{contact.name} · {contact.email}</p> : null}
          <p className="text-bean">{account.address ?? account.city}</p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wide text-bean">Event</p>
          <p className="font-medium">{opp.name}</p>
          <p>
            {opp.eventDate ? formatManila(`${opp.eventDate}T00:00:00+08:00`, { timeStyle: undefined, dateStyle: "long" }) : "Date to be confirmed"}
            {opp.headcount ? ` · ${opp.headcount} guests` : ""}
          </p>
          <p className="text-bean">Ref. {opp.reference}</p>
        </div>
      </section>

      <div className="overflow-x-auto py-5">
        <table className="w-full text-sm">
          <thead className="border-b border-border text-left text-xs uppercase tracking-wide text-bean">
            <tr>
              <th className="py-2 pr-3 font-medium">Item</th>
              <th className="px-3 py-2 text-right font-medium">Qty</th>
              <th className="px-3 py-2 text-right font-medium">Unit price</th>
              <th className="py-2 pl-3 text-right font-medium">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {lines.map((l) => (
              <tr key={l.id}>
                <td className="py-2 pr-3">{l.description}</td>
                <td className="px-3 py-2 text-right tabular-nums">{l.qty}</td>
                <td className="px-3 py-2 text-right tabular-nums">{formatPeso(l.unitPrice)}</td>
                <td className="py-2 pl-3 text-right tabular-nums">{formatPeso(l.lineTotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <dl className="ml-auto mt-4 grid w-full max-w-xs gap-1.5 text-sm">
          <T label="Subtotal" value={formatPeso(q.subtotal)} />
          {q.discountAmount ? <T label={`Discount (${q.discountBps / 100}%)`} value={`-${formatPeso(q.discountAmount)}`} /> : null}
          <T label={`Service charge (${q.serviceChargeBps / 100}%)`} value={formatPeso(q.serviceCharge)} />
          {q.deliveryFee ? <T label="Delivery fee" value={formatPeso(q.deliveryFee)} /> : null}
          <T label="VAT (12%)" value={formatPeso(q.vat)} />
          <div className="flex justify-between border-t border-roast pt-2 text-base font-semibold">
            <dt>Total</dt>
            <dd className="tabular-nums">{formatPeso(q.total)}</dd>
          </div>
          <T label="Deposit to confirm (50%)" value={formatPeso(Math.round(q.total / 2))} />
        </dl>
      </div>

      <section className="grid gap-2 border-t border-border pt-5 text-sm">
        <h2 className="text-base font-semibold">Terms</h2>
        <ul className="list-disc pl-5">
          {QUOTE_TERMS.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
        {q.notes ? <p className="text-bean">{q.notes}</p> : null}
        <p className="mt-3 text-xs text-bean">
          {DEMO_QUOTE_NOTICE} {FICTION_NOTICE}
        </p>
      </section>
    </article>
  );
}

function T({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-bean">{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}
