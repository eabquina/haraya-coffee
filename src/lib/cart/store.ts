"use client";

import { useSyncExternalStore } from "react";
import type { ArtSpec } from "@/db/schema";

/** Display prices here are a preview only; the server re-prices every line at checkout. */
export type CartLine = {
  key: string;
  productId: number;
  variantId: number | null;
  modifierIds: number[];
  qty: number;
  name: string;
  variantName: string | null;
  modifierNames: string[];
  unitPrice: number;
  art: ArtSpec;
};
export type Cart = { branchCode: string; lines: CartLine[] };

const KEY = "haraya-cart-v1";
const EMPTY: Cart = { branchCode: "MKT", lines: [] };
let cache: Cart | null = null;
const listeners = new Set<() => void>();

function read(): Cart {
  if (cache) return cache;
  try {
    const raw = typeof window !== "undefined" ? window.localStorage.getItem(KEY) : null;
    cache = raw ? (JSON.parse(raw) as Cart) : EMPTY;
  } catch {
    cache = EMPTY;
  }
  return cache;
}

function write(next: Cart) {
  cache = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {}
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      cache = null;
      l();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", onStorage);
  };
}

export function useCart(): Cart {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

export const cart = {
  setBranch(branchCode: string) {
    const c = read();
    // Prices and availability differ per branch, so switching clears the bag.
    write({ branchCode, lines: c.branchCode === branchCode ? c.lines : [] });
  },
  add(line: Omit<CartLine, "key">) {
    const c = read();
    const key = `${line.productId}:${line.variantId ?? 0}:${[...line.modifierIds].sort((a, b) => a - b).join(",")}`;
    const existing = c.lines.find((l) => l.key === key);
    const lines = existing ? c.lines.map((l) => (l.key === key ? { ...l, qty: Math.min(50, l.qty + line.qty) } : l)) : [...c.lines, { ...line, key }];
    write({ ...c, lines });
  },
  setQty(key: string, qty: number) {
    const c = read();
    write({ ...c, lines: qty <= 0 ? c.lines.filter((l) => l.key !== key) : c.lines.map((l) => (l.key === key ? { ...l, qty: Math.min(50, qty) } : l)) });
  },
  clear() {
    write({ ...read(), lines: [] });
  },
};
