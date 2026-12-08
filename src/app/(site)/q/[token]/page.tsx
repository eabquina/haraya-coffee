import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getQuoteDocument, todayManila } from "@/lib/server/catering";
import { canRespond } from "@/lib/domain/quotation";
import { QuoteDocument } from "@/components/catering/quote-document";
import { QuoteResponse } from "@/components/catering/quote-response";

export const metadata: Metadata = { title: "Your quotation", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function PublicQuotePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const doc = await getQuoteDocument({ token });
  if (!doc || doc.q.status === "draft") notFound();
  const { q } = doc;
  const expired = Boolean(q.validUntil && q.validUntil < todayManila());
  const open = canRespond(q.status) && !expired;

  const banner =
    q.status === "accepted"
      ? { tone: "bg-leaf-soft text-leaf", text: "You accepted this quotation. Thank you! We'll be in touch about the 50% deposit." }
      : q.status === "declined"
        ? { tone: "bg-danger-soft text-danger", text: "You declined this quotation." }
        : q.status === "superseded"
          ? { tone: "bg-warning-soft text-warning", text: "A newer version of this quotation has been issued. Please use the latest link we sent you." }
          : expired
            ? { tone: "bg-warning-soft text-warning", text: "This quotation has expired. Reply to us and we'll prepare a fresh one." }
            : null;

  return (
    <div className="mx-auto grid max-w-4xl gap-5 px-4 py-8 sm:px-6 sm:py-12">
      <h1 className="no-print text-3xl font-semibold">Your catering quotation</h1>
      {banner ? (
        <p role="status" className={`no-print rounded-md px-4 py-3 text-sm ${banner.tone}`}>
          {banner.text}
        </p>
      ) : null}
      <QuoteDocument data={doc} />
      {open ? <QuoteResponse token={token} /> : null}
    </div>
  );
}
