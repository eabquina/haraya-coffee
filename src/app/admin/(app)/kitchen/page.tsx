import { requireArea } from "@/lib/auth";
import { Badge } from "@/components/ui/badge";
import { EmptyState, PageHeader } from "@/components/ui/states";
import { formatManila } from "@/lib/domain/money";
import { getKitchenQueue, resolveBranch } from "@/lib/server/pos";
import { BranchPicker } from "@/components/pos/shift-panels";
import { AdvanceButton, Age, AutoRefresh } from "@/components/pos/kitchen-bits";

export const metadata = { title: "Kitchen display" };

const TONE = { paid: "info", preparing: "warning", ready: "success" } as const;
const BORDER = { paid: "border-info", preparing: "border-warning", ready: "border-leaf" } as const;
const FULFIL: Record<string, string> = { dine_in: "Dine in", takeout: "Takeout", pickup: "Pickup", delivery: "Delivery" };

export default async function KitchenPage({ searchParams }: { searchParams: Promise<{ branch?: string }> }) {
  const user = await requireArea("kitchen");
  const { branch: code } = await searchParams;
  const { branch, options } = await resolveBranch(user, code);
  if (!branch) {
    return (
      <>
        <PageHeader title="Kitchen display" />
        <EmptyState title="No branch assigned" body="Ask the owner to assign your account to a branch." />
      </>
    );
  }
  const queue = await getKitchenQueue(branch.id);
  const count = (s: string) => queue.filter((o) => o.status === s).length;
  const summary = queue.length === 0 ? "No orders waiting" : `${queue.length} order${queue.length === 1 ? "" : "s"}: ${count("paid")} new, ${count("preparing")} preparing, ${count("ready")} ready`;

  return (
    <>
      <PageHeader title="Kitchen display" description={`${branch.name} · today's POS and online orders`} actions={options.length > 0 ? <BranchPicker branches={options} current={branch.code} /> : null} />
      <div className="mb-4">
        <AutoRefresh summary={summary} />
      </div>
      {queue.length === 0 ? (
        <EmptyState title="All caught up" body="New paid orders appear here the moment they're charged." />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {queue.map((o) => {
            const status = o.status as keyof typeof TONE;
            return (
              <li key={o.id} className={`flex flex-col gap-3 rounded-lg border-2 bg-surface p-4 ${BORDER[status]}`}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-display text-xl font-semibold tabular-nums">{o.number}</p>
                    <p className="text-xs text-bean">
                      {o.channel === "online" ? "Online" : "POS"} · {FULFIL[o.fulfillment] ?? o.fulfillment}
                      {o.customerName ? ` · ${o.customerName}` : ""}
                    </p>
                  </div>
                  <div className="text-right">
                    <Badge tone={TONE[status]}>{status === "paid" ? "new" : status}</Badge>
                    <p className="mt-1 text-xs">
                      <Age since={o.placedAt.toISOString()} />
                    </p>
                  </div>
                </div>
                <ul className="grid gap-1.5 text-sm">
                  {o.lines.map((l) => (
                    <li key={l.id}>
                      <span className="font-semibold tabular-nums">{l.qty}×</span> {l.name}
                      {l.variant ? <span className="text-bean"> ({l.variant})</span> : null}
                      {l.modifiers.length > 0 ? <p className="pl-6 text-xs text-bean">{l.modifiers.join(", ")}</p> : null}
                    </li>
                  ))}
                </ul>
                {o.notes ? <p className="rounded-md bg-sunrise-soft px-3 py-2 text-sm">Note: {o.notes}</p> : null}
                {o.pickupAt ? <p className="text-xs text-bean">Pickup {formatManila(o.pickupAt, { dateStyle: undefined })}</p> : null}
                <div className="mt-auto">
                  <AdvanceButton orderId={o.id} from={status} number={o.number} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
