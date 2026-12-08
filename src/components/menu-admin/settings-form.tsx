"use client";

import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/input";
import { saveSettingsAction } from "@/app/admin/(app)/settings/actions";

export function SettingsForm({ initial }: { initial: { receiptFooter: string; serviceChargeNote: string } }) {
  const [pending, start] = React.useTransition();
  const [f, setF] = React.useState(initial);
  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await saveSettingsAction(f);
          if (r.ok) toast.success(r.message ?? "Saved.");
          else toast.error(r.error);
        });
      }}
    >
      <Field label="Receipt footer line" htmlFor="s-footer">
        <Input id="s-footer" maxLength={120} value={f.receiptFooter} onChange={(e) => setF({ ...f, receiptFooter: e.target.value })} />
      </Field>
      <Field label="Service charge note" htmlFor="s-sc" hint="Display only">
        <Textarea id="s-sc" maxLength={200} value={f.serviceChargeNote} onChange={(e) => setF({ ...f, serviceChargeNote: e.target.value })} />
      </Field>
      <div>
        <Button type="submit" disabled={pending || (f.receiptFooter === initial.receiptFooter && f.serviceChargeNote === initial.serviceChargeNote)}>
          {pending ? "Saving…" : "Save settings"}
        </Button>
      </div>
    </form>
  );
}
