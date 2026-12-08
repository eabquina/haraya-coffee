import Link from "next/link";
import { getBranchByCode, getMenu, listBranches } from "@/lib/server/menu";
import { ProductCard } from "@/components/site/product-card";
import { BranchPicker } from "@/components/site/branch-picker";
import { EmptyState } from "@/components/ui/states";

/** Shared body of /menu and /shop: a café picker, category jump links, and product cards. */
export async function MenuView({ branchCode, kinds, title, intro }: { branchCode?: string; kinds: string[]; title: string; intro: string }) {
  const branches = await listBranches({ retailOnly: true });
  const branch = (branchCode && (await getBranchByCode(branchCode))) || branches.find((b) => b.code === "MKT") || branches[0];
  const retail = branch.kind === "commissary" ? branches[0] : branch;
  const menu = await getMenu(retail.id, { kinds });
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-col gap-6 border-b border-border pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <h1 className="text-4xl font-semibold sm:text-5xl">{title}</h1>
          <p className="mt-3 text-bean">{intro}</p>
        </div>
        <BranchPicker branches={branches.map((b) => ({ code: b.code, name: b.name, city: b.city }))} value={retail.code} />
      </div>
      {menu.length === 0 ? (
        <div className="py-12">
          <EmptyState title="Nothing on the counter yet" body={`${retail.name} has nothing available here right now. Try another café.`} action={<Link href="/locations" className="text-sm font-medium text-terracotta-deep underline">See all locations</Link>} />
        </div>
      ) : (
        <>
          <nav aria-label="Categories" className="sticky top-[61px] z-20 -mx-4 flex gap-2 overflow-x-auto bg-paper/95 px-4 py-3 backdrop-blur sm:mx-0 sm:px-0">
            {menu.map((c) => (
              <a key={c.id} href={`#${c.slug}`} className="shrink-0 rounded-full border border-border bg-surface px-3 py-1.5 text-sm hover:border-primary">
                {c.name}
              </a>
            ))}
          </nav>
          {menu.map((c) => (
            <section key={c.id} id={c.slug} aria-labelledby={`h-${c.slug}`} className="scroll-mt-32 py-6">
              <h2 id={`h-${c.slug}`} className="mb-4 text-2xl font-semibold">{c.name}</h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {c.products.map((p) => (
                  <ProductCard key={p.id} product={p} branchCode={retail.code} branchName={retail.name} />
                ))}
              </div>
            </section>
          ))}
        </>
      )}
    </div>
  );
}
