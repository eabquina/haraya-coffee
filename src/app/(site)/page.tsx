import Link from "next/link";
import { ArrowRight, Bike, CalendarHeart, Coffee, MapPin, ShoppingBag } from "lucide-react";
import { getBranchByCode, getMenu, listBranches } from "@/lib/server/menu";
import { ProductArt } from "@/components/brand/product-art";
import { LogoMark, TAGLINE } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { formatPeso } from "@/lib/domain/money";

export default async function HomePage() {
  const [branches, mkt] = await Promise.all([listBranches({ retailOnly: true }), getBranchByCode("MKT")]);
  const menu = mkt ? await getMenu(mkt.id, { kinds: ["drink"] }) : [];
  const featured = (menu.find((c) => c.slug === "signature")?.products ?? menu.flatMap((c) => c.products)).slice(0, 4);

  return (
    <>
      <section className="relative overflow-hidden bg-roast text-crema">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 sm:px-6 md:grid-cols-[1.1fr_0.9fr] md:py-24">
          <div>
            <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-crema/10 px-3 py-1 text-sm text-crema/90">
              <Coffee className="size-4" aria-hidden /> Roasting in Quezon City since 2016
            </p>
            <h1 className="text-5xl font-semibold leading-[1.05] sm:text-6xl">{TAGLINE}</h1>
            <p className="mt-5 max-w-xl text-lg text-crema/85">
              Philippine-grown beans, roasted every week and poured at six cafés from Legazpi Village to Cebu IT Park. Order ahead for pick-up, get it delivered, or bring us to your next office merienda.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg" className="bg-sunrise text-roast hover:bg-sunrise/90">
                <Link href="/menu">
                  Order ahead <ArrowRight className="size-4" aria-hidden />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="border-crema/40 bg-transparent text-crema hover:bg-crema/10">
                <Link href="/catering">Plan catering</Link>
              </Button>
            </div>
          </div>
          <div className="relative mx-auto grid w-full max-w-sm grid-cols-2 gap-4" aria-hidden>
            <div className="absolute -inset-8 -z-0 rounded-full bg-terracotta/25 blur-3xl" />
            {featured.slice(0, 4).map((p, i) => (
              <div key={p.id} className={`relative grid aspect-square place-items-center rounded-2xl bg-crema ${i % 2 ? "translate-y-6" : ""}`}>
                <ProductArt art={p.art} className="h-4/5 w-auto" />
              </div>
            ))}
          </div>
        </div>
      </section>

      <section aria-labelledby="featured" className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <h2 id="featured" className="text-3xl font-semibold">House favourites</h2>
            <p className="mt-1 text-bean">The drinks our baristas make most — each one built on a local ingredient.</p>
          </div>
          <Link href="/menu" className="hidden text-sm font-medium text-terracotta-deep underline-offset-4 hover:underline sm:inline">Full menu →</Link>
        </div>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {featured.map((p) => (
            <li key={p.id} className="rounded-lg border border-border bg-surface p-4">
              <div className="grid aspect-[4/3] place-items-center rounded-md bg-crema">
                <ProductArt art={p.art} className="h-4/5 w-auto" />
              </div>
              <div className="mt-3 flex items-baseline justify-between gap-2">
                <h3 className="text-lg font-semibold">{p.name}</h3>
                <span className="text-sm">{formatPeso(p.price)}</span>
              </div>
              <p className="mt-1 line-clamp-2 text-sm text-bean">{p.description}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="bg-crema">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-14 sm:px-6 md:grid-cols-3">
          {[
            { icon: ShoppingBag, title: "Pick up, no queue", body: "Order at least 15 minutes ahead and your drink waits at the bar under your name." },
            { icon: Bike, title: "Delivery in your city", body: "Each café delivers within its own city. ₱79 delivery fee, ₱500 minimum order." },
            { icon: CalendarHeart, title: "Catering that shows up", body: "Coffee carts, merienda spreads and pastry boxes for teams of 20 to 500." },
          ].map(({ icon: Icon, title, body }) => (
            <div key={title} className="rounded-lg bg-paper p-6">
              <Icon className="size-6 text-terracotta-deep" aria-hidden />
              <h3 className="mt-3 text-xl font-semibold">{title}</h3>
              <p className="mt-2 text-sm text-bean">{body}</p>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="cafes" className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="grid gap-8 md:grid-cols-[1fr_1.4fr] md:items-start">
          <div>
            <LogoMark className="size-12" />
            <h2 id="cafes" className="mt-4 text-3xl font-semibold">Six cafés, one roastery</h2>
            <p className="mt-3 text-bean">
              Everything starts at our Quezon City commissary: green beans from Benguet, Sagada and Mt. Apo are roasted there, and the kitchen bakes the ensaymada and pandesal that go out at dawn.
            </p>
            <Button asChild variant="secondary" className="mt-5">
              <Link href="/locations">Find a café</Link>
            </Button>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2">
            {branches.map((b) => (
              <li key={b.code} className="flex gap-3 rounded-lg border border-border bg-surface p-4">
                <MapPin className="mt-0.5 size-5 shrink-0 text-terracotta-deep" aria-hidden />
                <div>
                  <p className="font-medium">{b.name}</p>
                  <p className="text-sm text-bean">{b.city} · {b.opensAt}–{b.closesAt}</p>
                  <Link href={`/menu?branch=${b.code}`} className="mt-1 inline-block text-sm font-medium text-terracotta-deep underline-offset-4 hover:underline">
                    Order from here
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
