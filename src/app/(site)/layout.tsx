import Link from "next/link";
import { Logo, FICTION_NOTICE, TAGLINE } from "@/components/brand/logo";
import { SettingUp } from "@/components/site/setting-up";
import { SiteNav } from "@/components/site/site-nav";
import { SITE_LINKS } from "@/components/site/site-links";
import { CartLink } from "@/components/site/cart-link";
import { getSiteState } from "@/lib/status";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const state = await getSiteState();
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-paper focus:px-3 focus:py-2">
        Skip to content
      </a>
      <header className="no-print sticky top-0 z-30 border-b border-border bg-paper/95 backdrop-blur">
        <div className="relative mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link href="/" aria-label="Haraya Coffee Co. home">
            <Logo compact />
          </Link>
          <div className="flex items-center gap-2">
            <SiteNav />
            <CartLink />
          </div>
        </div>
      </header>
      {state === "ready" ? (
        <main id="main" className="flex-1">
          {children}
        </main>
      ) : (
        <SettingUp state={state} />
      )}
      <footer className="no-print border-t border-border bg-roast text-crema">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-[2fr_1fr_1fr] sm:px-6">
          <div className="grid gap-3">
            <Logo tone="dark" compact />
            <p className="font-display text-lg">{TAGLINE}</p>
            <p className="max-w-sm text-sm text-crema/80">Roasted in Quezon City since 2016 and poured at six cafés from Makati to Cebu.</p>
          </div>
          <nav aria-label="Footer" className="grid content-start gap-2 text-sm">
            {SITE_LINKS.map((l) => (
              <Link key={l.href} href={l.href} className="hover:underline">
                {l.label}
              </Link>
            ))}
          </nav>
          <div className="grid content-start gap-2 text-sm">
            <Link href="/cart" className="hover:underline">Your bag</Link>
            <Link href="/admin/login" className="hover:underline">Staff sign-in</Link>
          </div>
        </div>
        <p className="border-t border-crema/15 px-4 py-4 text-center text-xs text-crema/80">{FICTION_NOTICE}</p>
      </footer>
    </>
  );
}
