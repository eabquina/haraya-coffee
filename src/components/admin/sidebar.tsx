"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import * as Icons from "lucide-react";
import { Menu, X, LogOut } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { cn } from "@/lib/utils";
import type { NavItem } from "./nav";

export function Sidebar({ items, user, branchName, logout }: { items: NavItem[]; user: { name: string; roleLabel: string }; branchName: string | null; logout: () => Promise<void> }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const active = (href: string) => (href === "/admin" ? path === "/admin" : path.startsWith(href));
  const nav = (
    <nav aria-label="Admin" className="grid gap-0.5">
      {items.map((it) => {
        const Icon = (Icons as unknown as Record<string, Icons.LucideIcon>)[it.icon] ?? Icons.Circle;
        return (
          <Link
            key={it.href}
            href={it.href}
            onClick={() => setOpen(false)}
            aria-current={active(it.href) ? "page" : undefined}
            className={cn("flex items-center gap-3 rounded-md px-3 py-2 text-sm", active(it.href) ? "bg-roast text-crema" : "text-roast hover:bg-crema")}
          >
            <Icon className="size-4" aria-hidden />
            {it.label}
          </Link>
        );
      })}
    </nav>
  );
  const footer = (
    <div className="mt-auto grid gap-2 border-t border-border pt-4">
      <div className="text-sm">
        <p className="font-medium">{user.name}</p>
        <p className="text-xs text-bean">
          {user.roleLabel}
          {branchName ? ` · ${branchName}` : ""}
        </p>
      </div>
      <form action={logout}>
        <button type="submit" className="flex items-center gap-2 text-sm text-terracotta-deep hover:underline">
          <LogOut className="size-4" aria-hidden /> Sign out
        </button>
      </form>
    </div>
  );
  return (
    <>
      <header className="no-print sticky top-0 z-30 flex items-center justify-between border-b border-border bg-paper px-4 py-3 lg:hidden">
        <Link href="/admin" aria-label="Admin home">
          <Logo compact />
        </Link>
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={open ? "Close menu" : "Open menu"} className="rounded-md p-2 hover:bg-crema">
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </header>
      {open ? <div className="no-print fixed inset-x-0 top-[57px] bottom-0 z-20 flex flex-col gap-4 overflow-y-auto bg-paper p-4 lg:hidden">{nav}{footer}</div> : null}
      <aside className="no-print sticky top-0 hidden h-screen w-60 shrink-0 flex-col gap-6 border-r border-border bg-paper p-4 lg:flex">
        <Link href="/admin" aria-label="Admin home">
          <Logo compact />
        </Link>
        <div className="overflow-y-auto">{nav}</div>
        {footer}
      </aside>
    </>
  );
}
