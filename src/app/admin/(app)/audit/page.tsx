import Link from "next/link";
import { requireArea } from "@/lib/auth";
import { PageHeader, EmptyState } from "@/components/ui/states";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/input";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { formatManila } from "@/lib/domain/money";
import { AUDIT_PAGE_SIZE, listAudit } from "@/lib/server/admin";

type SP = { user?: string; entity?: string; from?: string; to?: string; page?: string };
const dateOk = (s?: string) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : undefined);

/** Detail is shown as short key: value pairs; never raw JSON blobs. */
function summarize(detail: Record<string, unknown> | null) {
  if (!detail) return "";
  return Object.entries(detail)
    .map(([k, v]) => `${k}: ${typeof v === "object" && v !== null ? JSON.stringify(v) : String(v)}`)
    .join(" · ");
}

export default async function AuditPage({ searchParams }: { searchParams: Promise<SP> }) {
  await requireArea("audit");
  const sp = await searchParams;
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);
  const userId = Number.parseInt(sp.user ?? "", 10) || undefined;
  const filter = { userId, entity: sp.entity || undefined, from: dateOk(sp.from), to: dateOk(sp.to) };
  const { total, rows, users, entities } = await listAudit({ ...filter, page });
  const pages = Math.max(1, Math.ceil(total / AUDIT_PAGE_SIZE));

  const link = (p: number) => {
    const q = new URLSearchParams();
    if (userId) q.set("user", String(userId));
    if (filter.entity) q.set("entity", filter.entity);
    if (filter.from) q.set("from", filter.from);
    if (filter.to) q.set("to", filter.to);
    if (p > 1) q.set("page", String(p));
    return `/admin/audit?${q.toString()}`;
  };

  return (
    <>
      <PageHeader title="Audit log" description="Every change made in the back office, newest first. Dates are Manila time." />
      <form method="get" className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
        <Field label="User" htmlFor="a-user">
          <Select id="a-user" name="user" defaultValue={userId ? String(userId) : ""}>
            <option value="">Everyone</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Entity" htmlFor="a-entity">
          <Select id="a-entity" name="entity" defaultValue={filter.entity ?? ""}>
            <option value="">All</option>
            {entities.map((e) => (
              <option key={e} value={e}>
                {e}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="From" htmlFor="a-from">
          <Input id="a-from" type="date" name="from" defaultValue={filter.from} />
        </Field>
        <Field label="To" htmlFor="a-to">
          <Input id="a-to" type="date" name="to" defaultValue={filter.to} />
        </Field>
        <div className="flex gap-2">
          <Button type="submit">Filter</Button>
          <Button asChild variant="ghost">
            <Link href="/admin/audit">Clear</Link>
          </Button>
        </div>
      </form>

      {rows.length === 0 ? (
        <EmptyState title="No entries match" body="Widen the dates or clear a filter." />
      ) : (
        <Table>
          <THead>
            <TR>
              <TH>When</TH>
              <TH>User</TH>
              <TH>Action</TH>
              <TH>Entity</TH>
              <TH>Detail</TH>
            </TR>
          </THead>
          <TBody>
            {rows.map((r) => (
              <TR key={r.id}>
                <TD className="whitespace-nowrap text-bean">{formatManila(r.createdAt)}</TD>
                <TD className="whitespace-nowrap">{r.user ?? "System"}</TD>
                <TD className="whitespace-nowrap font-medium">{r.action}</TD>
                <TD className="whitespace-nowrap">
                  {r.entity}
                  {r.entityId ? <span className="text-bean"> #{r.entityId}</span> : null}
                </TD>
                <TD className="max-w-md break-words text-xs text-bean">{summarize(r.detail)}</TD>
              </TR>
            ))}
          </TBody>
        </Table>
      )}

      <nav aria-label="Pagination" className="mt-4 flex items-center justify-between text-sm text-bean">
        <span>
          {total.toLocaleString("en-PH")} entries · page {page} of {pages}
        </span>
        <span className="flex gap-2">
          {page > 1 ? (
            <Button asChild size="sm" variant="outline">
              <Link href={link(page - 1)}>Newer</Link>
            </Button>
          ) : null}
          {page < pages ? (
            <Button asChild size="sm" variant="outline">
              <Link href={link(page + 1)}>Older</Link>
            </Button>
          ) : null}
        </span>
      </nav>
    </>
  );
}
