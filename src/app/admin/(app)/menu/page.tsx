import { requireArea } from "@/lib/auth";
import { can, isBranchBound } from "@/lib/rbac";
import { PageHeader, EmptyState } from "@/components/ui/states";
import { BranchPicker } from "@/components/inventory/branch-picker";
import { ProductRow } from "@/components/menu-admin/product-row";
import { NewProductForm } from "@/components/menu-admin/new-product-form";
import { canChangeBranchMenu, listMenuAdmin } from "@/lib/server/admin";
import { listBranches } from "@/lib/server/menu";

export default async function MenuPage({ searchParams }: { searchParams: Promise<{ branch?: string }> }) {
  const user = await requireArea("menu");
  const sp = await searchParams;
  const retail = await listBranches({ retailOnly: true });
  const bound = isBranchBound(user.role);
  const options = bound ? retail.filter((b) => b.id === user.branchId) : retail;
  if (options.length === 0) return <EmptyState title="No branch to show" body="Your account isn't linked to a retail branch." />;
  const want = sp.branch?.toUpperCase();
  const branch = options.find((b) => b.code === want) ?? options.find((b) => b.code === "MKT") ?? options[0];
  const menu = await listMenuAdmin(branch.id);
  const canEdit = can(user.role, "menu_edit");
  const canToggle = canChangeBranchMenu(user, branch.id);

  return (
    <>
      <PageHeader
        title="Menu"
        description={`${branch.name} (${branch.code}). ${canEdit ? "Edit products for every branch, and set availability and prices here." : canToggle ? "Switch products on or off and set branch prices for your branch." : "View only."}`}
        actions={bound ? undefined : <BranchPicker branches={options} current={branch.code} />}
      />
      {canEdit ? (
        <div className="mb-6">
          <NewProductForm categories={menu.map((c) => ({ id: c.id, name: c.name }))} />
        </div>
      ) : null}
      <div className="grid gap-8">
        {menu.map((c) => (
          <section key={c.id} aria-labelledby={`cat-${c.id}`}>
            <h2 id={`cat-${c.id}`} className="mb-3 text-xl font-semibold">
              {c.name} <span className="text-sm font-normal text-bean">{c.products.length}</span>
            </h2>
            {c.products.length === 0 ? (
              <p className="text-sm text-bean">No products yet.</p>
            ) : (
              <ul className="grid gap-3 lg:grid-cols-2">
                {c.products.map((p) => (
                  <ProductRow
                    key={p.id}
                    branchId={branch.id}
                    branchCode={branch.code}
                    canToggle={canToggle}
                    canEdit={canEdit}
                    p={{
                      id: p.id,
                      name: p.name,
                      description: p.description,
                      basePrice: p.basePrice,
                      art: p.art,
                      isActive: p.isActive,
                      available: p.available,
                      priceOverride: p.priceOverride,
                      variants: p.variants.map((v) => ({ id: v.id, name: v.name, priceDelta: v.priceDelta })),
                      groups: p.groups.map((g) => ({ id: g.id, name: g.name })),
                    }}
                  />
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
    </>
  );
}
