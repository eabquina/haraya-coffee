"use client";

import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/server/inventory";

/** Runs a (bound) server action, then toasts its message or error. */
export function ActionButton({
  action,
  children,
  variant = "outline",
  confirm,
}: {
  action: () => Promise<ActionResult>;
  children: React.ReactNode;
  variant?: React.ComponentProps<typeof Button>["variant"];
  confirm?: string;
}) {
  const [pending, start] = React.useTransition();
  return (
    <Button
      size="sm"
      variant={variant}
      disabled={pending}
      onClick={() => {
        if (confirm && !window.confirm(confirm)) return;
        start(async () => {
          const r = await action();
          if (r.ok) toast.success(r.message ?? "Done.");
          else toast.error(r.error);
        });
      }}
    >
      {pending ? "Working…" : children}
    </Button>
  );
}
