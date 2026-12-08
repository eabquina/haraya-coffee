import { requireArea } from "@/lib/auth";
import { PageHeader } from "@/components/ui/states";
import { listBranches } from "@/lib/server/menu";
import { BranchCard } from "@/components/menu-admin/branch-card";

export default async function BranchesPage() {
  await requireArea("branches");
  const branches = await listBranches();
  return (
    <>
      <PageHeader title="Branches" description="Opening hours (Manila time), whether the branch is trading, and whether it takes online orders." />
      <ul className="grid gap-4 lg:grid-cols-2">
        {branches.map((b) => (
          <BranchCard key={b.id} b={{ id: b.id, code: b.code, name: b.name, kind: b.kind, city: b.city, address: b.address, phone: b.phone, opensAt: b.opensAt, closesAt: b.closesAt, isOpen: b.isOpen, acceptsOnline: b.acceptsOnline }} />
        ))}
      </ul>
    </>
  );
}
