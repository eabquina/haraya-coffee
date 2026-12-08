import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireArea } from "@/lib/auth";
import { getQuoteDocument } from "@/lib/server/catering";
import { QuoteDocument } from "@/components/catering/quote-document";
import { PrintButton } from "@/components/catering/print-button";

export const metadata: Metadata = { title: "Quotation print view" };

export default async function PrintPage({ params }: { params: Promise<{ quoteId: string }> }) {
  await requireArea("catering");
  const { quoteId } = await params;
  const id = Number(quoteId);
  if (!Number.isInteger(id) || id < 1) notFound();
  const doc = await getQuoteDocument({ id });
  if (!doc) notFound();
  return (
    <>
      <div className="no-print mx-auto mb-4 flex max-w-[210mm] flex-wrap items-center justify-between gap-2">
        <Link href={`/admin/catering/${doc.opp.id}`} className="inline-flex items-center gap-1 text-sm text-bean hover:text-roast">
          <ArrowLeft className="size-4" aria-hidden /> Back to opportunity
        </Link>
        <PrintButton />
      </div>
      <QuoteDocument data={doc} />
    </>
  );
}
