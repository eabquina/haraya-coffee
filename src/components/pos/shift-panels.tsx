"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Ban, Lock, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Field, Input, Select } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatManila, formatPeso, parsePeso } from "@/lib/domain/money";
import { closeShiftAction, openShiftAction, voidOrderAction } from "@/app/admin/(app)/pos/actions";

export function BranchPicker({ branches, current }: { branches: { code: string; name: string }[]; current: string }) {
  const router = useRouter();
  return (
    <div className="flex items-center gap-2">
      <label htmlFor="branch" className="text-sm text-bean">Branch</label>
      <Select id="branch" className="w-52" value={current} onChange={(e) => router.push(`?branch=${e.target.value}`)}>
        {branches.map((b) => (
          <option key={b.code} value={b.code}>{b.name}</option>
        ))}
      </Select>
    </div>
  );
}

export function OpenShiftForm({ branchId, branchName }: { branchId: number; branchName: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [float, setFloat] = useState("2000");
  const [error, setError] = useState<string | null>(null);
  return (
    <Card className="mx-auto max-w-md">
      <CardHeader>
        <CardTitle>Open a shift</CardTitle>
        <CardDescription>No shift is open at {branchName}. Count the drawer and enter the opening float to start taking payments.</CardDescription>
      </CardHeader>
      <CardContent>
        <form
          className="grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            setError(null);
            start(async () => {
              const r = await openShiftAction({ branchId, openingFloat: float });
              if (!r.ok) {
                setError(r.error);
                toast.error(r.error);
                return;
              }
              toast.success("Shift opened.");
              router.refresh();
            });
          }}
        >
          <Field label="Opening float (₱)" htmlFor="float" error={error ?? undefined}>
            <Input id="float" inputMode="decimal" value={float} onChange={(e) => setFloat(e.target.value)} aria-invalid={error ? true : undefined} />
          </Field>
          <Button type="submit" size="lg" disabled={pending}>
            <Play /> {pending ? "Opening…" : "Open shift"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

export type RecentOrder = { id: number; number: string; total: number; status: string; placedAt: Date; method: string | null; voidReason: string | null };

const STATUS_TONE: Record<string, "success" | "info" | "warning" | "danger" | "neutral"> = { paid: "info", preparing: "warning", ready: "success", completed: "neutral", voided: "danger" };

export function RecentOrders({ orders, canVoid }: { orders: RecentOrder[]; canVoid: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [voiding, setVoiding] = useState<number | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  function submit(orderId: number) {
    setError(null);
    start(async () => {
      const r = await voidOrderAction({ orderId, reason });
      if (!r.ok) {
        setError(r.error);
        toast.error(r.error);
        return;
      }
      toast.success("Order voided and stock restored.");
      setVoiding(null);
      setReason("");
      router.refresh();
    });
  }

  return (
    <Card className="no-print">
      <CardHeader>
        <CardTitle>Orders this shift</CardTitle>
        {!canVoid ? <CardDescription>Ask a manager to void an order.</CardDescription> : null}
      </CardHeader>
      <CardContent>
        {orders.length === 0 ? (
          <p className="text-sm text-bean">No orders yet.</p>
        ) : (
          <ul className="divide-y divide-border">
            {orders.map((o) => (
              <li key={o.id} className="py-2.5">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="font-medium tabular-nums">{o.number}</span>
                  <Badge tone={STATUS_TONE[o.status] ?? "neutral"}>{o.status}</Badge>
                  <span className="text-xs text-bean">{formatManila(o.placedAt, { dateStyle: undefined, timeStyle: "short" })} · {o.method ?? "unpaid"}</span>
                  <span className="ml-auto tabular-nums">{formatPeso(o.total)}</span>
                  {canVoid && o.status !== "voided" ? (
                    <Button variant="ghost" size="sm" onClick={() => { setVoiding(voiding === o.id ? null : o.id); setReason(""); setError(null); }} aria-expanded={voiding === o.id}>
                      <Ban /> Void
                    </Button>
                  ) : null}
                </div>
                {o.voidReason ? <p className="mt-1 text-xs text-bean">Voided: {o.voidReason}</p> : null}
                {voiding === o.id ? (
                  <form className="mt-2 grid gap-2 rounded-md bg-crema/60 p-3" onSubmit={(e) => { e.preventDefault(); submit(o.id); }}>
                    <Field label={`Reason for voiding ${o.number}`} htmlFor={`void-${o.id}`} error={error ?? undefined}>
                      <Input id={`void-${o.id}`} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} autoFocus />
                    </Field>
                    <div className="flex gap-2">
                      <Button type="submit" variant="danger" size="sm" disabled={pending || reason.trim().length < 3}>{pending ? "Voiding…" : "Confirm void"}</Button>
                      <Button type="button" variant="ghost" size="sm" onClick={() => setVoiding(null)}>Cancel</Button>
                    </div>
                  </form>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

export function CloseShift({ shiftId, expected, openingFloat, cashSales }: { shiftId: number; expected: number; openingFloat: number; cashSales: number }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [counted, setCounted] = useState("");
  const [error, setError] = useState<string | null>(null);
  const cents = parsePeso(counted);
  const diff = cents === null ? null : cents - expected;

  return (
    <Card className="no-print">
      <CardHeader>
        <CardTitle>Close shift</CardTitle>
        <CardDescription>Float {formatPeso(openingFloat)} + cash sales {formatPeso(cashSales)}</CardDescription>
      </CardHeader>
      <CardContent>
        <form
          className="grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            setError(null);
            start(async () => {
              const r = await closeShiftAction({ shiftId, counted });
              if (!r.ok) {
                setError(r.error);
                toast.error(r.error);
                return;
              }
              const d = r.data.counted - r.data.expected;
              toast.success(d === 0 ? "Shift closed. Drawer balances." : `Shift closed. Drawer is ${d > 0 ? "over" : "short"} by ${formatPeso(Math.abs(d))}.`);
              router.refresh();
            });
          }}
        >
          <p className="flex justify-between text-sm"><span className="text-bean">Expected cash</span><span className="font-semibold tabular-nums">{formatPeso(expected)}</span></p>
          <Field label="Counted cash (₱)" htmlFor="counted" error={error ?? undefined}>
            <Input id="counted" inputMode="decimal" value={counted} onChange={(e) => setCounted(e.target.value)} />
          </Field>
          <p className={`text-sm tabular-nums ${diff === null ? "text-bean" : diff === 0 ? "text-leaf" : "text-warning"}`} aria-live="polite">
            {diff === null ? "Enter the counted amount to see over/short." : diff === 0 ? "Balanced." : `${diff > 0 ? "Over" : "Short"} by ${formatPeso(Math.abs(diff))}`}
          </p>
          <Button type="submit" variant="outline" disabled={pending || cents === null}>
            <Lock /> {pending ? "Closing…" : "Close shift"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
