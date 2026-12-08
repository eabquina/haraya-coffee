import { requireArea } from "@/lib/auth";
import { isBranchBound } from "@/lib/rbac";
import { PageHeader, EmptyState } from "@/components/ui/states";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { formatManila } from "@/lib/domain/money";
import { canAccessBranch, listItems, listTransfers } from "@/lib/server/inventory";
import { db, schema } from "@/db";
import { asc } from "drizzle-orm";
import { TransferForm } from "@/components/inventory/transfer-form";
import { ActionButton } from "@/components/inventory/action-button";
import { cancelTransferAction, dispatchTransferAction, receiveTransferAction } from "../actions";

const TONE = { requested: "warning", in_transit: "info", received: "success", cancelled: "danger" } as const;
const LABEL = { requested: "Requested", in_transit: "In transit", received: "Received", cancelled: "Cancelled" } as const;

export default async function TransfersPage() {
  const user = await requireArea("inventory");
  const [all, items, transfers] = await Promise.all([db().select().from(schema.branches).orderBy(asc(schema.branches.id)), listItems(), listTransfers(user)]);
  const hq = all.find((b) => b.code === "HQ") ?? all[0];
  const own = isBranchBound(user.role) ? all.find((b) => b.id === user.branchId) : undefined;
  const defaultFrom = hq;
  const defaultTo = own ?? all.find((b) => b.code === "MKT") ?? all[1];

  return (
    <>
      <PageHeader title="Transfers" description="Move stock between branches. The sending branch dispatches, the receiving branch confirms." />
      <Card className="mb-8">
        <CardHeader>
          <CardTitle>Request a transfer</CardTitle>
          <CardDescription>Stock only moves when the transfer is dispatched and received.</CardDescription>
        </CardHeader>
        <CardContent>
          <TransferForm branches={all.map((b) => ({ id: b.id, code: b.code, name: b.name }))} defaultFromId={defaultFrom.id} defaultToId={defaultTo.id} items={items.map((i) => ({ id: i.id, name: i.name, unit: i.unit, cost: i.costPerUnit }))} />
        </CardContent>
      </Card>

      {transfers.length === 0 ? (
        <EmptyState title="No transfers yet" body="Request the first one above." />
      ) : (
        <Table>
          <THead>
            <TR>
              <TH>Number</TH>
              <TH>Route</TH>
              <TH>Lines</TH>
              <TH>Status</TH>
              <TH>Dates</TH>
              <TH>
                <span className="sr-only">Actions</span>
              </TH>
            </TR>
          </THead>
          <TBody>
            {transfers.map((t) => (
              <TR key={t.id}>
                <TD className="font-medium">{t.number}</TD>
                <TD className="whitespace-nowrap">
                  {t.fromCode} → {t.toCode}
                </TD>
                <TD className="max-w-64 text-xs text-bean">
                  {t.lines.slice(0, 3).map((l) => `${l.item} ×${l.qty.toLocaleString("en-PH")} ${l.unit}`).join(", ")}
                  {t.lines.length > 3 ? ` +${t.lines.length - 3} more` : ""}
                </TD>
                <TD>
                  <Badge tone={TONE[t.status as keyof typeof TONE] ?? "neutral"}>{LABEL[t.status as keyof typeof LABEL] ?? t.status}</Badge>
                </TD>
                <TD className="whitespace-nowrap text-xs text-bean">
                  {t.receivedAt ? `Received ${formatManila(t.receivedAt, { timeStyle: undefined })}` : t.shippedAt ? `Shipped ${formatManila(t.shippedAt, { timeStyle: undefined })}` : `Requested ${formatManila(t.createdAt, { timeStyle: undefined })}`}
                </TD>
                <TD>
                  <div className="flex gap-2">
                    {t.status === "requested" && canAccessBranch(user, t.fromBranchId) ? (
                      <ActionButton variant="leaf" action={dispatchTransferAction.bind(null, t.id)}>
                        Dispatch
                      </ActionButton>
                    ) : null}
                    {t.status === "in_transit" && canAccessBranch(user, t.toBranchId) ? (
                      <ActionButton variant="leaf" action={receiveTransferAction.bind(null, t.id)}>
                        Receive
                      </ActionButton>
                    ) : null}
                    {t.status === "requested" ? (
                      <ActionButton confirm={`Cancel ${t.number}?`} action={cancelTransferAction.bind(null, t.id)}>
                        Cancel
                      </ActionButton>
                    ) : null}
                  </div>
                </TD>
              </TR>
            ))}
          </TBody>
        </Table>
      )}
    </>
  );
}
