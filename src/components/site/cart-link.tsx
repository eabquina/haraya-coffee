"use client";

import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { useCart } from "@/lib/cart/store";

export function CartLink() {
  const { lines } = useCart();
  const count = lines.reduce((s, l) => s + l.qty, 0);
  return (
    <Link href="/cart" className="relative inline-flex items-center gap-2 rounded-full bg-roast px-4 py-2 text-sm font-medium text-crema hover:bg-roast/90">
      <ShoppingBag className="size-4" aria-hidden />
      <span>Bag</span>
      <span className="sr-only">, {count} items</span>
      {count > 0 ? (
        <span aria-hidden className="grid min-w-5 place-items-center rounded-full bg-sunrise px-1 text-xs font-semibold text-roast">
          {count}
        </span>
      ) : null}
    </Link>
  );
}
