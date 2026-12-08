"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/admin/inventory", label: "Stock" },
  { href: "/admin/inventory/purchase-orders", label: "Purchase orders" },
  { href: "/admin/inventory/transfers", label: "Transfers" },
  { href: "/admin/inventory/counts", label: "Stock counts" },
];

export function InventoryTabs() {
  const pathname = usePathname();
  const branch = useSearchParams().get("branch");
  return (
    <nav aria-label="Inventory sections" className="mb-6 flex gap-1 overflow-x-auto border-b border-border">
      {TABS.map((t) => {
        const active = t.href === "/admin/inventory" ? pathname === t.href : pathname.startsWith(t.href);
        return (
          <Link
            key={t.href}
            href={branch ? `${t.href}?branch=${branch}` : t.href}
            aria-current={active ? "page" : undefined}
            className={cn("whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium", active ? "border-primary text-roast" : "border-transparent text-bean hover:text-roast")}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
