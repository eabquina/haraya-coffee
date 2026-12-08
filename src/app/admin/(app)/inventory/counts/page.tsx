import Link from "next/link";
import { requireArea } from "@/lib/auth";
import { PageHeader, EmptyState } from "@/components/ui/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { formatManila } from "@/lib/domain/money";
import { listCounts, resolveBranch } from "@/lib/server/inventory";
import { BranchPicker } from "@/components/inventory/branch-picker";
import { StartCountButton } from "@/components/inventory/count-sheet";

const TONE = { open: "warning", submitted: "info", approved: "success" } as const;

export default async function CountsPage({ searchParams }: { searchParams: Promise<{ branch?: string }> }) {
  const user = await requireArea("inventory");
  const sp = await searchParams;
  const [{ branches, branch, pickable }, counts] = await Promise.all([resolveBranch(user, sp.branch), listCounts(user)]);

  return (
    <>
      <PageHeader title="Stock counts" description="Snapshot the expected stock, enter what is on the shelf, and post the differences as adjustments." actions={pickable ? <BranchPicker branches={branches} current={branch.code} /> : undefined} />
      <Card className="mb-8">
        <CardHeader>
          <CardTitle>
            Count {branch.name} ({branch.code})
          </CardTitle>
          <CardDescription>Starting a count freezes the expected quantities as they are now. Sales that happen while you count are kept when you post.</CardDescription>
        </CardHeader>
        <CardContent>
          <StartCountButton branchId={branch.id} code={branch.code} />
        </CardContent>
      </Card>
      {counts.length === 0 ? (
        <EmptyState title="No counts yet" body="Start one above." />
      ) : (
        <Table>
          <THead>
            <TR>
              <TH>Count</TH>
              <TH>Branch</TH>
              <TH>Started</TH>
              <TH>Progress</TH>
              <TH>Status</TH>
              <TH>
                <span className="sr-only">Open</span>
              </TH>
            </TR>
          </THead>
          <TBody>
            {counts.map((c) => (
              <TR key={c.id}>
                <TD className="font-medium">#{c.id}</TD>
                <TD>{c.branch}</TD>
                <TD className="whitespace-nowrap text-bean">{formatManila(c.createdAt)}</TD>
                <TD className="tabular-nums text-bean">
                  {c.countedCount} of {c.lineCount} counted
                </TD>
                <TD>
                  <Badge tone={TONE[c.status as keyof typeof TONE] ?? "neutral"}>{c.status === "approved" ? "Posted" : c.status === "open" ? "In progress" : c.status}</Badge>
                </TD>
                <TD>
                  <Button asChild size="sm" variant="outline">
                    <Link href={`/admin/inventory/counts/${c.id}`}>{c.status === "open" ? "Continue" : "View"}</Link>
                  </Button>
                </TD>
              </TR>
            ))}
          </TBody>
        </Table>
      )}
    </>
  );
}
