import { Suspense } from "react";
import { requireArea } from "@/lib/auth";
import { InventoryTabs } from "@/components/inventory/inventory-tabs";

export default async function InventoryLayout({ children }: { children: React.ReactNode }) {
  await requireArea("inventory");
  return (
    <>
      <Suspense fallback={<div className="mb-6 h-10" />}>
        <InventoryTabs />
      </Suspense>
      {children}
    </>
  );
}
