import type { Metadata } from "next";
import { listBranches } from "@/lib/server/menu";
import { Checkout } from "@/components/site/checkout";

export const metadata: Metadata = { title: "Your bag" };

export default async function CartPage() {
  const branches = (await listBranches({ retailOnly: true })).map((b) => ({ code: b.code, name: b.name, city: b.city, opensAt: b.opensAt, closesAt: b.closesAt, acceptsOnline: b.acceptsOnline }));
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <h1 className="mb-6 text-4xl font-semibold">Checkout</h1>
      <Checkout branches={branches} />
    </div>
  );
}
