import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileText, Printer } from "lucide-react";
import { requireArea } from "@/lib/auth";
import { getOpportunity } from "@/lib/server/catering";
import { formatManila, formatPeso } from "@/lib/domain/money";
import { PageHeader, EmptyState } from "@/components/ui/states";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { ActivityForm } from "@/components/catering/activity-form";
import { StageMover } from "@/components/catering/stage-mover";
import { QUOTE_STATUS_TONE, STAGE_LABEL, STAGE_TONE, type Stage } from "@/components/catering/shared";

export const metadata: Metadata = { title: "Catering opportunity" };

export default async function OpportunityPage({ params }: { params: Promise<{ id: string }> }) {
  await requireArea("catering");
  const { id } = await params;
  const oppId = Number(id);
  if (!Number.isInteger(oppId) || oppId < 1) notFound();
  const data = await getOpportunity(oppId);
  if (!data) notFound();
  const { opp, account, contact, ownerName, activities, quotes, orders } = data;
  const editable = quotes.some((q) => q.status === "draft" || q.status === "sent");
  const latest = quotes.find((q) => q.status !== "superseded");

  return (
    <>
      <Link href="/admin/catering" className="no-print mb-3 inline-flex items-center gap-1 text-sm text-bean hover:text-roast">
        <ArrowLeft className="size-4" aria-hidden /> Pipeline
      </Link>
      <PageHeader
        title={account.name}
        description={`${opp.reference} · ${opp.name}`}
        actions={
          <>
            <Badge tone={STAGE_TONE[opp.stage as Stage] ?? "neutral"} className="self-center">
              {STAGE_LABEL[opp.stage as Stage] ?? opp.stage}
            </Badge>
            <Button asChild>
              <Link href={`/admin/catering/${opp.id}/quote${latest && (latest.status === "draft" || latest.status === "sent") ? `?quote=${latest.id}` : ""}`}>
                <FileText aria-hidden /> {latest && (latest.status === "draft" || latest.status === "sent") ? "Edit quotation" : "New quotation"}
              </Link>
            </Button>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="grid content-start gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Event details</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                <Item label="Event date" value={opp.eventDate ?? "To be confirmed"} />
                <Item label="Headcount" value={opp.headcount ? `${opp.headcount} guests` : "Not given"} />
                <Item label="Estimated value" value={formatPeso(opp.valueEstimate)} />
                <Item label="Source" value={opp.source.replace("_", " ")} />
                <Item label="Owner" value={ownerName ?? "Unassigned"} />
                <Item label="Created" value={formatManila(opp.createdAt, { timeStyle: undefined })} />
              </dl>
              {opp.notes ? <p className="mt-4 whitespace-pre-line rounded-md bg-crema/60 p-3 text-sm">{opp.notes}</p> : null}
              <div className="mt-4 flex items-center gap-3 border-t border-border pt-4">
                <span className="text-sm text-bean">Stage</span>
                <StageMover id={opp.id} stage={opp.stage} />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Quotations</CardTitle>
            </CardHeader>
            <CardContent>
              {quotes.length === 0 ? (
                <EmptyState title="No quotation yet" body="Build one from the packages, then send the share link." />
              ) : (
                <div className="overflow-x-auto">
                  <Table className="w-full text-sm">
                    <THead>
                      <TR>
                        <TH>Number</TH>
                        <TH>Status</TH>
                        <TH className="text-right">Total</TH>
                        <TH>Valid until</TH>
                        <TH>
                          <span className="sr-only">Actions</span>
                        </TH>
                      </TR>
                    </THead>
                    <TBody>
                      {quotes.map((q) => (
                        <TR key={q.id}>
                          <TD className="font-medium">
                            {q.number} <span className="text-bean">v{q.version}</span>
                          </TD>
                          <TD>
                            <Badge tone={QUOTE_STATUS_TONE[q.status] ?? "neutral"}>{q.status}</Badge>
                          </TD>
                          <TD className="text-right tabular-nums">{formatPeso(q.total)}</TD>
                          <TD>{q.validUntil ?? "—"}</TD>
                          <TD>
                            <div className="flex justify-end gap-1">
                              {q.status === "draft" || q.status === "sent" ? (
                                <Button asChild size="sm" variant="outline">
                                  <Link href={`/admin/catering/${opp.id}/quote?quote=${q.id}`}>{q.status === "sent" ? "Revise" : "Edit"}</Link>
                                </Button>
                              ) : null}
                              {q.status === "sent" ? (
                                <Button asChild size="sm" variant="ghost">
                                  <Link href={`/q/${q.token}`} target="_blank">Client link</Link>
                                </Button>
                              ) : null}
                              <Button asChild size="sm" variant="ghost" aria-label={`Print ${q.number} version ${q.version}`}>
                                <Link href={`/admin/catering/quotes/${q.id}/print`}>
                                  <Printer aria-hidden />
                                </Link>
                              </Button>
                            </div>
                          </TD>
                        </TR>
                      ))}
                    </TBody>
                  </Table>
                </div>
              )}
              {editable ? <p className="mt-3 text-xs text-bean">Revising a sent quotation creates a new version and supersedes the old one.</p> : null}
            </CardContent>
          </Card>

          {orders.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle>Catering orders</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-2 text-sm">
                {orders.map((o) => (
                  <p key={o.id} className="flex flex-wrap justify-between gap-2">
                    <span className="font-medium">{o.number} · {o.eventDate}</span>
                    <span>
                      {formatPeso(o.total)} · deposit {formatPeso(o.depositDue)} ({o.depositPaid >= o.depositDue ? "paid" : "due"}) · {o.status.replace("_", " ")}
                    </span>
                  </p>
                ))}
              </CardContent>
            </Card>
          ) : null}
        </div>

        <div className="grid content-start gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Client</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-1 text-sm">
              <p className="font-medium">{account.name}</p>
              <p className="text-bean">{account.industry} · {account.city}</p>
              {account.address ? <p className="text-bean">{account.address}</p> : null}
              {contact ? (
                <div className="mt-3 border-t border-border pt-3">
                  <p className="font-medium">{contact.name}</p>
                  {contact.title ? <p className="text-bean">{contact.title}</p> : null}
                  <a href={`mailto:${contact.email}`} className="text-terracotta-deep underline-offset-2 hover:underline">{contact.email}</a>
                  {contact.phone ? <p className="text-bean">{contact.phone}</p> : null}
                </div>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Log activity</CardTitle>
            </CardHeader>
            <CardContent>
              <ActivityForm opportunityId={opp.id} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Timeline</CardTitle>
            </CardHeader>
            <CardContent>
              <ol className="grid gap-4">
                {activities.map(({ a, userName }) => (
                  <li key={a.id} className="grid gap-0.5 border-l-2 border-border pl-3 text-sm">
                    <p className="flex flex-wrap items-center gap-2">
                      <Badge tone={a.kind === "task" && !a.doneAt ? "warning" : "neutral"}>{a.kind}</Badge>
                      <span className="text-xs text-bean">{formatManila(a.createdAt)}</span>
                    </p>
                    <p>{a.body}</p>
                    <p className="text-xs text-bean">
                      {userName ?? "Client / system"}
                      {a.kind === "task" && !a.doneAt && a.dueAt ? ` · due ${formatManila(a.dueAt, { timeStyle: undefined })}` : ""}
                    </p>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-bean">{label}</dt>
      <dd className="mt-0.5">{value}</dd>
    </div>
  );
}
