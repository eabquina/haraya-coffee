import type { Metadata } from "next";
import Link from "next/link";
import { Clock, MapPin, Phone } from "lucide-react";
import { listBranches } from "@/lib/server/menu";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { withinHours } from "@/lib/domain/online-order";

export const metadata: Metadata = { title: "Locations" };

export default async function LocationsPage() {
  const branches = await listBranches();
  const now = new Date();
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <h1 className="text-4xl font-semibold sm:text-5xl">Locations</h1>
      <p className="mt-3 max-w-2xl text-bean">Six cafés and the roastery that feeds them. Hours are Philippine time; delivery runs within each café&apos;s own city.</p>
      <ul className="mt-8 grid gap-4 md:grid-cols-2">
        {branches.map((b) => {
          const commissary = b.kind === "commissary";
          const open = b.isOpen && withinHours(b, now);
          return (
            <li key={b.code} className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-2xl font-semibold">{b.name}</h2>
                {commissary ? <Badge tone="ube">Roastery &amp; kitchen</Badge> : b.kind === "flagship" ? <Badge tone="brand">Flagship</Badge> : null}
              </div>
              <p className="flex gap-2 text-sm"><MapPin className="size-4 shrink-0 text-terracotta-deep" aria-hidden />{b.address}</p>
              <p className="flex gap-2 text-sm"><Clock className="size-4 shrink-0 text-terracotta-deep" aria-hidden />Daily {b.opensAt}–{b.closesAt}{" "}
                {!commissary ? <span className={open ? "text-leaf" : "text-bean"}>· {open ? "Open now" : "Closed now"}</span> : null}
              </p>
              <p className="flex gap-2 text-sm"><Phone className="size-4 shrink-0 text-terracotta-deep" aria-hidden />{b.phone}</p>
              {commissary ? (
                <p className="text-sm text-bean">Our roastery and commissary kitchen. It isn&apos;t open to walk-ins and doesn&apos;t take online orders.</p>
              ) : (
                <div className="mt-auto flex flex-wrap gap-2 pt-2">
                  <Button asChild size="sm"><Link href={`/menu?branch=${b.code}`}>Order from {b.name.replace("Haraya ", "")}</Link></Button>
                  {b.acceptsOnline ? null : <Badge tone="warning">Online orders paused</Badge>}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
