import type { Metadata } from "next";
import { Coffee, Cake, Building2 } from "lucide-react";
import { formatPeso } from "@/lib/domain/money";
import { addDaysKey, listPackages, todayManila } from "@/lib/server/catering";
import { InquiryForm } from "@/components/catering/inquiry-form";

export const metadata: Metadata = {
  title: "Catering",
  description: "Office merienda, a coffee cart for your event, or a celebration with Haraya Coffee Co. Packages priced per head.",
};
export const dynamic = "force-dynamic";

const USES = [
  { icon: Building2, title: "Office merienda", body: "Brewed coffee, pastries and ube treats set up at your pantry or meeting room, with clean-up included." },
  { icon: Coffee, title: "Coffee cart", body: "A barista and a cart at your launch, training day or open house. We pour; your guests mingle." },
  { icon: Cake, title: "Celebrations", body: "Birthdays, christenings and small weddings. Tell us the mood and we'll suggest the table." },
];

export default async function CateringPage() {
  const packages = await listPackages();
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <section className="max-w-2xl">
        <p className="text-sm font-semibold uppercase tracking-widest text-terracotta-deep">Catering</p>
        <h1 className="mt-2 text-4xl font-semibold sm:text-5xl">Coffee for the whole room.</h1>
        <p className="mt-4 text-lg text-bean">
          From a Friday merienda for twenty to a coffee cart for two hundred, we roast, brew and serve. Send us the date and headcount and we&apos;ll reply within one business day.
        </p>
      </section>

      <section aria-label="What we cater" className="mt-10 grid gap-4 sm:grid-cols-3">
        {USES.map(({ icon: Icon, title, body }) => (
          <div key={title} className="rounded-lg border border-border bg-surface p-5">
            <Icon className="size-6 text-terracotta-deep" aria-hidden />
            <h2 className="mt-3 text-xl font-semibold">{title}</h2>
            <p className="mt-1 text-sm text-bean">{body}</p>
          </div>
        ))}
      </section>

      <section aria-labelledby="packages" className="mt-14">
        <h2 id="packages" className="text-2xl font-semibold">Packages</h2>
        <p className="mt-1 text-sm text-bean">Prices are per guest, before service charge and VAT. We&apos;ll quote the exact total.</p>
        <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {packages.map((p) => (
            <li key={p.id} className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-5">
              <h3 className="text-lg font-semibold">{p.name}</h3>
              <p className="text-sm text-bean">{p.description}</p>
              <p className="mt-auto pt-2">
                <span className="font-display text-2xl font-semibold text-roast">{formatPeso(p.pricePerHead)}</span>
                <span className="text-sm text-bean"> per head · min. {p.minPax} guests</span>
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="inquire" className="mt-14 grid max-w-3xl gap-4">
        <h2 id="inquire" className="text-2xl font-semibold">Tell us about your event</h2>
        <InquiryForm packages={packages.map((p) => ({ id: p.id, name: `${p.name} — ${formatPeso(p.pricePerHead)} per head` }))} minDate={addDaysKey(todayManila(), 3)} />
      </section>
    </div>
  );
}
