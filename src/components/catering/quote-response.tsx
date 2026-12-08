"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { respondAction } from "@/app/(site)/q/[token]/actions";
import { Button } from "@/components/ui/button";

export function QuoteResponse({ token }: { token: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  function respond(decision: "accept" | "decline") {
    if (pending) return;
    start(async () => {
      const r = await respondAction(token, decision);
      if (r.ok) {
        setMessage({ tone: "ok", text: r.status === "accepted" ? `Thank you! Order ${r.orderNumber ?? ""} is confirmed. We'll be in touch about the deposit.` : "We've noted that you declined. Thank you for considering us." });
        router.refresh();
      } else setMessage({ tone: "error", text: r.error });
    });
  }

  return (
    <div className="no-print grid gap-3 rounded-lg border border-border bg-surface p-5">
      <h2 className="text-lg font-semibold">Ready to decide?</h2>
      <p className="text-sm text-bean">Accepting confirms the booking; a 50% deposit is due to hold the date.</p>
      <div className="flex flex-wrap gap-3">
        <Button type="button" variant="leaf" size="lg" disabled={pending} onClick={() => respond("accept")}>
          {pending ? "Working…" : "Accept quotation"}
        </Button>
        <Button type="button" variant="outline" size="lg" disabled={pending} onClick={() => respond("decline")}>
          Decline
        </Button>
      </div>
      <div aria-live="polite">
        {message ? <p role={message.tone === "error" ? "alert" : "status"} className={message.tone === "error" ? "text-sm text-danger" : "text-sm text-leaf"}>{message.text}</p> : null}
      </div>
    </div>
  );
}
