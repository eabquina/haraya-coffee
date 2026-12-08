"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Copy, Plus, Printer, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { saveQuoteAction } from "@/app/admin/(app)/catering/actions";
import { computeQuote } from "@/lib/domain/quotation";
import { formatPeso, parsePeso } from "@/lib/domain/money";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { QUOTE_STATUS_TONE } from "./shared";

type Pkg = { id: number; name: string; pricePerHead: number; minPax: number };
type Line = { key: number; packageId: number | null; description: string; qty: string; price: string };
type Initial = {
  quoteId: number | null;
  number: string | null;
  version: number | null;
  status: string;
  token: string | null;
  discountBps: number;
  serviceChargeBps: number;
  deliveryFee: number;
  validUntil: string;
  notes: string;
  lines: { packageId: number | null; description: string; qty: number; unitPrice: number }[];
};

const pesoText = (c: number) => (c / 100).toFixed(2);
const pct = (bps: number) => String(bps / 100);

export function QuoteBuilder({ opportunityId, packages, defaultQty, initial }: { opportunityId: number; packages: Pkg[]; defaultQty: number; initial: Initial }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [seq, setSeq] = useState(initial.lines.length);
  const [lines, setLines] = useState<Line[]>(initial.lines.map((l, i) => ({ key: i, packageId: l.packageId, description: l.description, qty: String(l.qty), price: pesoText(l.unitPrice) })));
  const [discount, setDiscount] = useState(pct(initial.discountBps));
  const [service, setService] = useState(pct(initial.serviceChargeBps));
  const [delivery, setDelivery] = useState(pesoText(initial.deliveryFee));
  const [validUntil, setValidUntil] = useState(initial.validUntil);
  const [notes, setNotes] = useState(initial.notes);
  const [token, setToken] = useState(initial.token);
  const [copied, setCopied] = useState(false);
  const [status, setStatus] = useState(initial.status);
  const [meta, setMeta] = useState({ quoteId: initial.quoteId, number: initial.number, version: initial.version });

  const locked = status === "accepted" || status === "declined" || status === "superseded";
  const parsed = useMemo(() => {
    const ls = lines.map((l) => ({ ...l, qtyN: Number(l.qty), priceC: parsePeso(l.price) }));
    const valid = ls.every((l) => Number.isInteger(l.qtyN) && l.qtyN >= 1 && l.priceC !== null && l.priceC >= 0 && l.description.trim());
    const disc = Number(discount);
    const svc = Number(service);
    const del = parsePeso(delivery);
    const ok = valid && ls.length > 0 && disc >= 0 && disc <= 100 && svc >= 0 && svc <= 30 && del !== null && del >= 0;
    const totals = computeQuote({
      lines: ls.map((l) => ({ qty: Number.isFinite(l.qtyN) ? l.qtyN : 0, unitPrice: l.priceC ?? 0 })),
      discountBps: Math.round((Number.isFinite(disc) ? disc : 0) * 100),
      serviceChargeBps: Math.round((Number.isFinite(svc) ? svc : 0) * 100),
      deliveryFee: del ?? 0,
    });
    return { ls, ok, totals, del: del ?? 0 };
  }, [lines, discount, service, delivery]);

  function addPackage(id: string) {
    const p = packages.find((x) => x.id === Number(id));
    if (!p) return;
    const qty = Math.max(defaultQty, p.minPax);
    setLines((prev) => [...prev, { key: seq, packageId: p.id, description: `${p.name} — ${qty} guests`, qty: String(qty), price: pesoText(p.pricePerHead) }]);
    setSeq(seq + 1);
  }
  const addFree = () => {
    setLines((prev) => [...prev, { key: seq, packageId: null, description: "", qty: "1", price: "0.00" }]);
    setSeq(seq + 1);
  };
  const patch = (key: number, p: Partial<Line>) => setLines((prev) => prev.map((l) => (l.key === key ? { ...l, ...p } : l)));

  function save(send: boolean) {
    if (!parsed.ok) {
      toast.error("Check the lines, percentages and amounts first.");
      return;
    }
    start(async () => {
      const r = await saveQuoteAction(
        {
          opportunityId,
          quoteId: meta.quoteId,
          lines: parsed.ls.map((l) => ({ packageId: l.packageId, description: l.description.trim(), qty: l.qtyN, unitPrice: l.priceC! })),
          discountBps: Math.round(Number(discount) * 100),
          serviceChargeBps: Math.round(Number(service) * 100),
          deliveryFee: parsed.del,
          validUntil: validUntil || null,
          notes: notes.trim() || null,
        },
        send,
      );
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      setMeta({ quoteId: r.quoteId, number: r.number, version: r.version });
      setStatus(r.status);
      setToken(r.token);
      toast.success(send ? `Quotation ${r.number} sent` : r.supersededVersion ? `Saved as version ${r.version}; v${r.supersededVersion} superseded` : "Draft saved");
      if (r.quoteId !== initial.quoteId) router.replace(`/admin/catering/${opportunityId}/quote?quote=${r.quoteId}`);
      else router.refresh();
    });
  }

  async function copyLink() {
    await navigator.clipboard.writeText(`${window.location.origin}/q/${token}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const t = parsed.totals;
  return (
    <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
      <div className="grid content-start gap-6">
        {meta.number ? (
          <p className="flex flex-wrap items-center gap-2 text-sm">
            <Badge tone={QUOTE_STATUS_TONE[status] ?? "neutral"}>{status}</Badge>
            <span className="font-medium">{meta.number} v{meta.version}</span>
            {status === "sent" ? <span className="text-bean">Saving changes creates version {(meta.version ?? 1) + 1} and supersedes this one.</span> : null}
          </p>
        ) : null}
        {locked ? <p role="alert" className="rounded-md bg-warning-soft px-3 py-2 text-sm text-warning">This quotation is {status} and can&apos;t be edited. Go back to the opportunity to start a new one.</p> : null}

        <Card>
          <CardHeader>
            <CardTitle>Lines</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4">
            {lines.length === 0 ? <p className="text-sm text-bean">No lines yet. Add a package or a free item.</p> : null}
            <ul className="grid gap-4">
              {lines.map((l, i) => (
                <li key={l.key} className="grid gap-3 rounded-md border border-border p-3 sm:grid-cols-[1fr_5rem_8rem_auto] sm:items-end">
                  <Field label={`Line ${i + 1} description`} htmlFor={`d${l.key}`}>
                    <Input id={`d${l.key}`} value={l.description} onChange={(e) => patch(l.key, { description: e.target.value })} disabled={locked} maxLength={200} />
                  </Field>
                  <Field label="Qty" htmlFor={`q${l.key}`}>
                    <Input id={`q${l.key}`} inputMode="numeric" value={l.qty} onChange={(e) => patch(l.key, { qty: e.target.value })} disabled={locked} />
                  </Field>
                  <Field label="Unit price (₱)" htmlFor={`p${l.key}`}>
                    <Input id={`p${l.key}`} inputMode="decimal" value={l.price} onChange={(e) => patch(l.key, { price: e.target.value })} disabled={locked} />
                  </Field>
                  <div className="flex items-center justify-between gap-2 sm:flex-col sm:items-end">
                    <span className="text-sm font-medium tabular-nums">{formatPeso((Number(l.qty) || 0) * (parsePeso(l.price) ?? 0))}</span>
                    <Button type="button" variant="ghost" size="sm" onClick={() => setLines((prev) => prev.filter((x) => x.key !== l.key))} disabled={locked} aria-label={`Remove line ${i + 1}`}>
                      <Trash2 aria-hidden />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap items-end gap-3">
              <Field label="Add a package" htmlFor="add-pkg">
                <Select id="add-pkg" value="" onChange={(e) => addPackage(e.target.value)} disabled={locked} className="min-w-56">
                  <option value="">Choose a package…</option>
                  {packages.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — {formatPeso(p.pricePerHead)}
                    </option>
                  ))}
                </Select>
              </Field>
              <Button type="button" variant="outline" onClick={addFree} disabled={locked}>
                <Plus aria-hidden /> Free item
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Terms</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <Field label="Discount (%)" htmlFor="disc">
              <Input id="disc" inputMode="decimal" value={discount} onChange={(e) => setDiscount(e.target.value)} disabled={locked} />
            </Field>
            <Field label="Service charge (%)" htmlFor="svc">
              <Input id="svc" inputMode="decimal" value={service} onChange={(e) => setService(e.target.value)} disabled={locked} />
            </Field>
            <Field label="Delivery fee (₱)" htmlFor="del">
              <Input id="del" inputMode="decimal" value={delivery} onChange={(e) => setDelivery(e.target.value)} disabled={locked} />
            </Field>
            <Field label="Valid until" htmlFor="valid">
              <Input id="valid" type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} disabled={locked} />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Notes shown to the client" htmlFor="notes">
                <Textarea id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} disabled={locked} maxLength={1500} />
              </Field>
            </div>
          </CardContent>
        </Card>
      </div>

      <aside className="grid content-start gap-4 lg:sticky lg:top-6 lg:self-start" aria-label="Quotation summary">
        <Card>
          <CardHeader>
            <CardTitle>Totals</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-2 text-sm" aria-live="polite">
              <Row label="Subtotal" value={formatPeso(t.subtotal)} />
              {t.discountAmount ? <Row label={`Discount (${discount || 0}%)`} value={`-${formatPeso(t.discountAmount)}`} /> : null}
              <Row label={`Service charge (${service || 0}%)`} value={formatPeso(t.serviceCharge)} />
              <Row label="Delivery fee" value={formatPeso(t.deliveryFee)} />
              <Row label="VAT (12%)" value={formatPeso(t.vat)} />
              <div className="flex justify-between border-t border-border pt-2 text-base font-semibold">
                <dt>Total</dt>
                <dd className="tabular-nums">{formatPeso(t.total)}</dd>
              </div>
              <Row label="50% deposit to confirm" value={formatPeso(Math.round(t.total / 2))} />
            </dl>
          </CardContent>
        </Card>

        <div className="grid gap-2">
          <Button type="button" variant="outline" onClick={() => save(false)} disabled={pending || locked}>
            {pending ? "Saving…" : "Save draft"}
          </Button>
          <Button type="button" onClick={() => save(true)} disabled={pending || locked}>
            {pending ? "Working…" : "Send to client"}
          </Button>
          {meta.quoteId ? (
            <Button asChild variant="ghost">
              <Link href={`/admin/catering/quotes/${meta.quoteId}/print`}>
                <Printer aria-hidden /> Print view
              </Link>
            </Button>
          ) : null}
        </div>

        {token && status === "sent" ? (
          <Card>
            <CardHeader>
              <CardTitle>Share link</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-2 text-sm">
              <code className="break-all rounded-md bg-crema px-2 py-1.5 text-xs">/q/{token}</code>
              <div className="flex gap-2">
                <Button type="button" size="sm" variant="outline" onClick={copyLink}>
                  {copied ? <Check aria-hidden /> : <Copy aria-hidden />} {copied ? "Copied" : "Copy link"}
                </Button>
                <Button asChild size="sm" variant="ghost">
                  <Link href={`/q/${token}`} target="_blank">Open</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : null}
      </aside>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-bean">{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}
