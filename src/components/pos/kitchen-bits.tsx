"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { advanceOrderAction } from "@/app/admin/(app)/kitchen/actions";

/** Re-fetches the server component every 5 s and announces the queue size politely. */
export function AutoRefresh({ summary }: { summary: string }) {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, 5000);
    return () => clearInterval(t);
  }, [router]);
  return (
    <p className="text-xs text-bean" aria-live="polite" role="status">
      {summary} · refreshes every 5 seconds
    </p>
  );
}

const LABEL: Record<string, string> = { paid: "Start preparing", preparing: "Mark ready", ready: "Hand over" };

export function AdvanceButton({ orderId, from, number }: { orderId: number; from: "paid" | "preparing" | "ready"; number: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      size="lg"
      variant={from === "ready" ? "leaf" : "default"}
      className="w-full"
      disabled={pending}
      aria-label={`${LABEL[from]} for ${number}`}
      onClick={() =>
        start(async () => {
          const r = await advanceOrderAction({ orderId, from });
          if (!r.ok) toast.error(r.error);
          else toast.success(`${number} is ${r.status === "completed" ? "handed over" : r.status}.`);
          router.refresh();
        })
      }
    >
      {pending ? "Updating…" : LABEL[from]}
    </Button>
  );
}

export function Age({ since }: { since: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(t);
  }, []);
  const mins = Math.max(0, Math.floor((now - new Date(since).getTime()) / 60000));
  const late = mins >= 10;
  return <span suppressHydrationWarning className={late ? "font-semibold text-danger" : "text-bean"}>{mins < 1 ? "just now" : `${mins} min`}{late ? " — late" : ""}</span>;
}
