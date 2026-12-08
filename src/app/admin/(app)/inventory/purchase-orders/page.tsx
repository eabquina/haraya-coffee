import { requireArea } from "@/lib/auth";
import { PageHeader, EmptyState } from "@/components/ui/states";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { formatManila, formatPeso } from "@/lib/domain/money";
import { accessibleBranches, listItems, listPurchaseOrders, listSuppliers, resolveBranch } from "@/lib/server/inventory";
import { PurchaseOrderForm } from "@/components/inventory/po-form";
import { ActionButton } from "@/components/inventory/action-button";
import { receivePurchaseOrderAction, cancelPurchaseOrderAction } from "../actions";

const TONE = { draft: "neutral", sent: "info", received: "success", cancelled: "danger" } as const;

export default async function PurchaseOrdersPage({ searchParams }: { searchParams: Promise<{ branch?: string }> }) {
  const user = await requireArea("inventory");
  const sp = await searchParams;
  const [{ branch }, branches, pos, suppliers, items] = await Promise.all([resolveBranch(user, sp.branch), accessibleBranches(user), listPurchaseOrders(user), listSuppliers(), listItems()]);

  return (
    <>
      <PageHeader title="Purchase orders" description="Order from suppliers, then receive the delivery to add it to stock." />
      <Card className="mb-8">
        <CardHeader>
          <CardTitle>New purchase order</CardTitle>
        </CardHeader>
        <CardContent>
          <PurchaseOrderForm branches={branches} defaultBranchId={branch.id} suppliers={suppliers} items={items.map((i) => ({ id: i.id, name: i.name, unit: i.unit, cost: i.costPerUnit }))} />
        </CardContent>
      </Card>

      {pos.length === 0 ? (
        <EmptyState title="No purchase orders yet" body="Create the first one above." />
      ) : (
        <Table>
          <THead>
            <TR>
              <TH>Number</TH>
              <TH>Branch</TH>
              <TH>Supplier</TH>
              <TH>Lines</TH>
              <TH className="text-right">Total</TH>
              <TH>Status</TH>
              <TH>Dates</TH>
              <TH>
                <span className="sr-only">Actions</span>
              </TH>
            </TR>
          </THead>
          <TBody>
            {pos.map((p) => (
              <TR key={p.id}>
                <TD className="font-medium">{p.number}</TD>
                <TD>{p.branch}</TD>
                <TD>{p.supplier}</TD>
                <TD className="max-w-64 text-xs text-bean">
                  {p.lines.slice(0, 3).map((l) => `${l.item} ×${l.qty.toLocaleString("en-PH")} ${l.unit}`).join(", ")}
                  {p.lines.length > 3 ? ` +${p.lines.length - 3} more` : ""}
                </TD>
                <TD className="text-right tabular-nums">{formatPeso(p.total)}</TD>
                <TD>
                  <Badge tone={TONE[p.status as keyof typeof TONE] ?? "neutral"}>{p.status}</Badge>
                </TD>
                <TD className="whitespace-nowrap text-xs text-bean">
                  {p.receivedAt ? `Received ${formatManila(p.receivedAt, { timeStyle: undefined })}` : p.expectedAt ? `Due ${formatManila(p.expectedAt, { timeStyle: undefined })}` : formatManila(p.createdAt, { timeStyle: undefined })}
                </TD>
                <TD>
                  {p.status === "draft" || p.status === "sent" ? (
                    <div className="flex gap-2">
                      <ActionButton variant="leaf" action={receivePurchaseOrderAction.bind(null, p.id)}>
                        Receive
                      </ActionButton>
                      <ActionButton confirm={`Cancel ${p.number}?`} action={cancelPurchaseOrderAction.bind(null, p.id)}>
                        Cancel
                      </ActionButton>
                    </div>
                  ) : null}
                </TD>
              </TR>
            ))}
          </TBody>
        </Table>
      )}
    </>
  );
}
