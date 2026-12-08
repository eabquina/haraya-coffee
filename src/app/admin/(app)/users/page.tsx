import { requireArea } from "@/lib/auth";
import { PageHeader } from "@/components/ui/states";
import { Badge } from "@/components/ui/badge";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { ROLE_LABEL, type Role } from "@/lib/rbac";
import { formatManila } from "@/lib/domain/money";
import { listUsers } from "@/lib/server/admin";
import { listBranches } from "@/lib/server/menu";
import { NewUserForm, ActiveToggle } from "@/components/menu-admin/user-controls";

export default async function UsersPage() {
  const me = await requireArea("users");
  const [users, branches] = await Promise.all([listUsers(), listBranches()]);
  return (
    <>
      <PageHeader title="Users" description="Who can sign in, and what they can open. Only the owner manages accounts." />
      <div className="mb-6">
        <NewUserForm branches={branches.map((b) => ({ id: b.id, code: b.code, name: b.name }))} />
      </div>
      <Table>
        <THead>
          <TR>
            <TH>Name</TH>
            <TH>Email</TH>
            <TH>Role</TH>
            <TH>Branch</TH>
            <TH>Added</TH>
            <TH>Status</TH>
            <TH>
              <span className="sr-only">Actions</span>
            </TH>
          </TR>
        </THead>
        <TBody>
          {users.map((u) => (
            <TR key={u.id}>
              <TD className="font-medium">{u.name}</TD>
              <TD className="text-bean">{u.email}</TD>
              <TD>{ROLE_LABEL[u.role as Role] ?? u.role}</TD>
              <TD>{u.branch ?? "All"}</TD>
              <TD className="whitespace-nowrap text-bean">{formatManila(u.createdAt, { timeStyle: undefined })}</TD>
              <TD>
                <Badge tone={u.active ? "success" : "neutral"}>{u.active ? "Active" : "Deactivated"}</Badge>
              </TD>
              <TD>{u.id === me.id ? <span className="text-xs text-bean">You</span> : <ActiveToggle id={u.id} active={u.active} name={u.name} />}</TD>
            </TR>
          ))}
        </TBody>
      </Table>
    </>
  );
}
