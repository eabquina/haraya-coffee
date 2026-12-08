"use client";

import { usePathname, useRouter } from "next/navigation";
import { Select, Label } from "@/components/ui/input";

export function BranchPicker({ branches, value }: { branches: { code: string; name: string; city: string }[]; value: string }) {
  const router = useRouter();
  const path = usePathname();
  return (
    <div className="flex items-center gap-2">
      <Label htmlFor="branch-pick" className="shrink-0 text-sm">Ordering from</Label>
      <Select id="branch-pick" value={value} onChange={(e) => router.push(`${path}?branch=${e.target.value}`)} className="w-auto min-w-56">
        {branches.map((b) => (
          <option key={b.code} value={b.code}>
            {b.name} · {b.city}
          </option>
        ))}
      </Select>
    </div>
  );
}
