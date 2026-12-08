"use client";

import * as React from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { saveCountAction, startCountAction } from "@/app/admin/(app)/inventory/actions";

type Line = { id: number; item: string; unit: string; expectedQty: number; countedQty: number | null };

export function StartCountButton({ branchId, code }: { branchId: number; code: string }) {
  const [pending, start] = React.useTransition();
  const router = useRouter();
  return (
    <Button
      disabled={pending}
      onClick={() =>
        start(async () => {
          const r = await startCountAction(branchId);
          if (r.ok && r.id) {
            toast.success(r.message);
            router.push(`/admin/inventory/counts/${r.id}`);
          } else if (!r.ok) toast.error(r.error);
        })
      }
    >
      {pending ? "Starting…" : `Start a count for ${code}`}
    </Button>
  );
}

export function CountSheet({ countId, lines, readOnly }: { countId: number; lines: Line[]; readOnly: boolean }) {
  const [vals, setVals] = React.useState<Record<number, string>>(() => Object.fromEntries(lines.map((l) => [l.id, l.countedQty === null ? "" : String(l.countedQty)])));
  const [pending, start] = React.useTransition();
  const router = useRouter();

  const entries = () => lines.map((l) => ({ lineId: l.id, counted: vals[l.id].trim() === "" ? null : Number(vals[l.id]) }));
  const invalid = entries().some((e) => e.counted !== null && !Number.isFinite(e.counted));

  function save(post: boolean) {
    if (invalid) return toast.error("Counted quantities must be numbers.");
    if (post && !window.confirm("Post this count? Variances become stock adjustments and the count is closed.")) return;
    start(async () => {
      const r = await saveCountAction(countId, entries(), post);
      if (r.ok) {
        toast.success(r.message);
        if (post) router.push("/admin/inventory/counts");
      } else toast.error(r.error);
    });
  }

  return (
    <div className="grid gap-4">
      <Table>
        <THead>
          <TR>
            <TH>Item</TH>
            <TH className="text-right">Expected</TH>
            <TH className="text-right">Counted</TH>
            <TH className="text-right">Variance</TH>
          </TR>
        </THead>
        <TBody>
          {lines.map((l) => {
            const raw = vals[l.id];
            const counted = raw.trim() === "" ? null : Number(raw);
            const variance = counted === null || !Number.isFinite(counted) ? null : Math.round((counted - l.expectedQty) * 1000) / 1000;
            return (
              <TR key={l.id}>
                <TD>{l.item}</TD>
                <TD className="text-right tabular-nums">
                  {l.expectedQty.toLocaleString("en-PH")} {l.unit}
                </TD>
                <TD className="text-right">
                  {readOnly ? (
                    <span className="tabular-nums">{l.countedQty === null ? "—" : l.countedQty.toLocaleString("en-PH")}</span>
                  ) : (
                    <Input aria-label={`Counted ${l.item} in ${l.unit}`} inputMode="decimal" className="ml-auto h-8 w-28 text-right tabular-nums" value={raw} onChange={(e) => setVals((v) => ({ ...v, [l.id]: e.target.value }))} />
                  )}
                </TD>
                <TD className={`text-right tabular-nums ${variance ? (variance < 0 ? "text-danger" : "text-leaf") : "text-bean"}`}>{variance === null ? "—" : variance > 0 ? `+${variance}` : variance}</TD>
              </TR>
            );
          })}
        </TBody>
      </Table>
      {readOnly ? null : (
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" disabled={pending} onClick={() => save(false)}>
            Save progress
          </Button>
          <Button disabled={pending} onClick={() => save(true)}>
            Post count
          </Button>
        </div>
      )}
    </div>
  );
}
