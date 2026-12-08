import Link from "next/link";
import { notFound } from "next/navigation";
import { requireArea } from "@/lib/auth";
import { PageHeader } from "@/components/ui/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatManila } from "@/lib/domain/money";
import { getCount } from "@/lib/server/inventory";
import { CountSheet } from "@/components/inventory/count-sheet";

export default async function CountPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireArea("inventory");
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const data = await getCount(user, id);
  if (!data) notFound();
  const { count, lines } = data;
  const open = count.status === "open";
  return (
    <>
      <PageHeader
        title={`Stock count #${count.id}`}
        description={`${count.branch} · started ${formatManila(count.createdAt)}`}
        actions={
          <>
            <Badge tone={open ? "warning" : "success"}>{open ? "In progress" : "Posted"}</Badge>
            <Button asChild variant="outline" size="sm">
              <Link href="/admin/inventory/counts">All counts</Link>
            </Button>
          </>
        }
      />
      <CountSheet countId={count.id} lines={lines} readOnly={!open} />
    </>
  );
}
