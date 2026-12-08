"use client";

import * as React from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";

export type ItemOption = { id: number; name: string; unit: string; cost: number };
export type Line = { key: number; itemId: string; qty: string; cost: string };

let seq = 1;
export const blankLine = (): Line => ({ key: seq++, itemId: "", qty: "", cost: "" });

export function LineRows({ items, lines, setLines, withCost }: { items: ItemOption[]; lines: Line[]; setLines: React.Dispatch<React.SetStateAction<Line[]>>; withCost?: boolean }) {
  const patch = (key: number, p: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...p } : l)));
  return (
    <div className="grid gap-2">
      {lines.map((l, i) => {
        const item = items.find((x) => String(x.id) === l.itemId);
        return (
          <div key={l.key} className="grid grid-cols-[1fr_6rem] items-end gap-2 sm:grid-cols-[1fr_7rem_8rem_auto]">
            <Select
              aria-label={`Line ${i + 1} item`}
              value={l.itemId}
              onChange={(e) => {
                const it = items.find((x) => String(x.id) === e.target.value);
                patch(l.key, { itemId: e.target.value, cost: withCost && it && !l.cost ? String(+(it.cost / 100).toFixed(4)) : l.cost });
              }}
              className="col-span-2 sm:col-span-1"
            >
              <option value="">Choose item…</option>
              {items.map((it) => (
                <option key={it.id} value={it.id}>
                  {it.name} ({it.unit})
                </option>
              ))}
            </Select>
            <Input aria-label={`Line ${i + 1} quantity${item ? ` in ${item.unit}` : ""}`} inputMode="decimal" placeholder={item ? `Qty (${item.unit})` : "Qty"} value={l.qty} onChange={(e) => patch(l.key, { qty: e.target.value })} />
            {withCost ? <Input aria-label={`Line ${i + 1} unit cost in pesos`} inputMode="decimal" placeholder="₱ per unit" value={l.cost} onChange={(e) => patch(l.key, { cost: e.target.value })} /> : null}
            <Button type="button" variant="ghost" size="icon" aria-label={`Remove line ${i + 1}`} disabled={lines.length === 1} onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}>
              <Trash2 />
            </Button>
          </div>
        );
      })}
      <div>
        <Button type="button" variant="ghost" size="sm" onClick={() => setLines((ls) => [...ls, blankLine()])}>
          <Plus /> Add line
        </Button>
      </div>
    </div>
  );
}
