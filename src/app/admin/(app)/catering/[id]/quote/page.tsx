import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireArea } from "@/lib/auth";
import { addDaysKey, getOpportunity, getQuote, listPackages, todayManila } from "@/lib/server/catering";
import { PageHeader } from "@/components/ui/states";
import { QuoteBuilder } from "@/components/catering/quote-builder";

export const metadata: Metadata = { title: "Quotation builder" };

export default async function QuotePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ quote?: string }> }) {
  await requireArea("catering");
  const { id } = await params;
  const { quote: quoteParam } = await searchParams;
  const oppId = Number(id);
  if (!Number.isInteger(oppId) || oppId < 1) notFound();
  const data = await getOpportunity(oppId);
  if (!data) notFound();
  const packages = await listPackages();

  let existing = null;
  if (quoteParam) {
    const qid = Number(quoteParam);
    existing = Number.isInteger(qid) ? await getQuote(qid) : null;
    if (!existing || existing.quote.opportunityId !== oppId) notFound();
  }
  const q = existing?.quote;
  const initial = {
    quoteId: q?.id ?? null,
    number: q?.number ?? null,
    version: q?.version ?? null,
    status: q?.status ?? "new",
    token: q?.status === "sent" ? q.token : null,
    discountBps: q?.discountBps ?? 0,
    serviceChargeBps: q?.serviceChargeBps ?? 1000,
    deliveryFee: q?.deliveryFee ?? 0,
    validUntil: q?.validUntil ?? addDaysKey(todayManila(), 14),
    notes: q?.notes ?? "Prices include setup and clean-up. Final headcount needed 5 days before the event.",
    lines: (existing?.lines ?? []).map((l) => ({ packageId: l.packageId, description: l.description, qty: l.qty, unitPrice: l.unitPrice })),
  };

  return (
    <>
      <Link href={`/admin/catering/${oppId}`} className="mb-3 inline-flex items-center gap-1 text-sm text-bean hover:text-roast">
        <ArrowLeft className="size-4" aria-hidden /> {data.account.name}
      </Link>
      <PageHeader title={q ? `Quotation ${q.number}` : "New quotation"} description={`${data.opp.reference} · ${data.opp.name}${data.opp.headcount ? ` · ${data.opp.headcount} guests` : ""}`} />
      <QuoteBuilder
        key={q?.id ?? "new"}
        opportunityId={oppId}
        defaultQty={data.opp.headcount ?? 25}
        packages={packages.map((p) => ({ id: p.id, name: p.name, pricePerHead: p.pricePerHead, minPax: p.minPax }))}
        initial={initial}
      />
    </>
  );
}
