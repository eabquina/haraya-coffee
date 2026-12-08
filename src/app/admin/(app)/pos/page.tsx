import { requireArea } from "@/lib/auth";
import { Badge } from "@/components/ui/badge";
import { EmptyState, PageHeader } from "@/components/ui/states";
import { formatManila, formatPeso } from "@/lib/domain/money";
import { getMenu } from "@/lib/server/menu";
import { getOpenShift, getShiftOrders, resolveBranch, shiftCash } from "@/lib/server/pos";
import { PosTerminal } from "@/components/pos/pos-terminal";
import { BranchPicker, CloseShift, OpenShiftForm, RecentOrders } from "@/components/pos/shift-panels";

export const metadata = { title: "Point of sale" };

export default async function PosPage({ searchParams }: { searchParams: Promise<{ branch?: string }> }) {
  const user = await requireArea("pos");
  const { branch: code } = await searchParams;
  const { branch, options } = await resolveBranch(user, code);
  if (!branch) {
    return (
      <>
        <PageHeader title="Point of sale" />
        <EmptyState title="No branch assigned" body="Ask the owner to assign your account to a branch." />
      </>
    );
  }
  const open = await getOpenShift(branch.id);
  const picker = options.length > 0 ? <BranchPicker branches={options} current={branch.code} /> : null;

  if (!open) {
    return (
      <>
        <PageHeader title="Point of sale" description={branch.name} actions={picker} />
        <OpenShiftForm branchId={branch.id} branchName={branch.name} />
      </>
    );
  }

  const [menu, orders, cash] = await Promise.all([
    getMenu(branch.id, { kinds: ["drink", "food"] }),
    getShiftOrders(open.shift.id),
    shiftCash(open.shift.id, open.shift.openingFloat),
  ]);

  return (
    <>
      <PageHeader
        title="Point of sale"
        description={`${branch.name} · shift opened ${formatManila(open.shift.openedAt, { dateStyle: undefined })} by ${open.openedBy.split(" ")[0]} · float ${formatPeso(open.shift.openingFloat)}`}
        actions={
          <>
            <Badge tone="success">Shift open</Badge>
            {picker}
          </>
        }
      />
      <PosTerminal key={branch.id} branch={{ id: branch.id, name: branch.name }} menu={menu} cashierFirstName={user.name.split(" ")[0]} />
      <div className="no-print mt-6 grid gap-4 lg:grid-cols-[minmax(0,1fr)_23rem]">
        <RecentOrders orders={orders} canVoid={user.role !== "cashier"} />
        <CloseShift shiftId={open.shift.id} expected={cash.expected} openingFloat={open.shift.openingFloat} cashSales={cash.cashSales} />
      </div>
    </>
  );
}
