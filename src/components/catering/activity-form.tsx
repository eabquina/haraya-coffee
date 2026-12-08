"use client";

import { useRef, useTransition } from "react";
import { toast } from "sonner";
import { logActivityAction } from "@/app/admin/(app)/catering/actions";
import { ACTIVITY_KINDS } from "./shared";
import { Button } from "@/components/ui/button";
import { Field, Select, Textarea } from "@/components/ui/input";

export function ActivityForm({ opportunityId }: { opportunityId: number }) {
  const [pending, start] = useTransition();
  const ref = useRef<HTMLFormElement>(null);
  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    start(async () => {
      const r = await logActivityAction({ opportunityId, kind: String(f.get("kind")) as (typeof ACTIVITY_KINDS)[number], body: String(f.get("body") ?? "") });
      if (r.ok) {
        toast.success("Activity logged");
        ref.current?.reset();
      } else toast.error(r.error);
    });
  }
  return (
    <form ref={ref} onSubmit={onSubmit} className="grid gap-3">
      <Field label="Type" htmlFor="act-kind">
        <Select id="act-kind" name="kind" defaultValue="note">
          {ACTIVITY_KINDS.map((k) => (
            <option key={k} value={k}>
              {k[0].toUpperCase() + k.slice(1)}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="What happened?" htmlFor="act-body">
        <Textarea id="act-body" name="body" required maxLength={1000} className="min-h-20" />
      </Field>
      <Button type="submit" disabled={pending} className="justify-self-start">
        {pending ? "Saving…" : "Log activity"}
      </Button>
    </form>
  );
}
