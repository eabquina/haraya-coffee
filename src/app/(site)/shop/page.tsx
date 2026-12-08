import type { Metadata } from "next";
import { MenuView } from "@/components/site/menu-view";

export const metadata: Metadata = { title: "Shop" };

export default async function ShopPage({ searchParams }: { searchParams: Promise<{ branch?: string }> }) {
  const { branch } = await searchParams;
  return (
    <MenuView
      branchCode={branch}
      kinds={["merch"]}
      title="Beans & goods"
      intro="Whole-bean and ground coffee roasted weekly, drip bags for the office drawer, and a few well-made things for the road. Pick up at your café or have it delivered in the same city."
    />
  );
}
