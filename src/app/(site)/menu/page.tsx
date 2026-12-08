import type { Metadata } from "next";
import { MenuView } from "@/components/site/menu-view";

export const metadata: Metadata = { title: "Menu" };

export default async function MenuPage({ searchParams }: { searchParams: Promise<{ branch?: string }> }) {
  const { branch } = await searchParams;
  return (
    <MenuView
      branchCode={branch}
      kinds={["drink", "food"]}
      title="The menu"
      intro="Espresso pulled from beans we roast in Quezon City, Filipino flavours in every cup, and all-day plates from our commissary kitchen. Prices and availability are for the café you pick."
    />
  );
}
