"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { SITE_LINKS } from "./site-links";


export function SiteNav() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const link = (l: (typeof SITE_LINKS)[number], extra = "") => (
    <Link
      key={l.href}
      href={l.href}
      onClick={() => setOpen(false)}
      aria-current={path.startsWith(l.href) ? "page" : undefined}
      className={cn("rounded-md px-3 py-2 text-sm font-medium hover:bg-crema", path.startsWith(l.href) ? "text-terracotta-deep" : "text-roast", extra)}
    >
      {l.label}
    </Link>
  );
  return (
    <>
      <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
        {SITE_LINKS.map((l) => link(l))}
      </nav>
      <button type="button" className="rounded-md p-2 hover:bg-crema md:hidden" aria-expanded={open} aria-label={open ? "Close menu" : "Open menu"} onClick={() => setOpen(!open)}>
        {open ? <X className="size-5" /> : <Menu className="size-5" />}
      </button>
      {open ? (
        <nav aria-label="Main" className="absolute inset-x-0 top-full z-40 grid gap-1 border-b border-border bg-paper p-4 shadow-sm md:hidden">
          {SITE_LINKS.map((l) => link(l, "text-base"))}
        </nav>
      ) : null}
    </>
  );
}
