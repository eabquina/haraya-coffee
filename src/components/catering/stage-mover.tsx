"use client";

import { useId, useTransition } from "react";
import { toast } from "sonner";
import { moveStageAction } from "@/app/admin/(app)/catering/actions";
import { STAGES, STAGE_LABEL } from "./shared";
import { Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export function StageMover({ id, stage, label = "Move to" }: { id: number; stage: string; label?: string }) {
  const [pending, start] = useTransition();
  const selectId = useId();
  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const next = String(new FormData(e.currentTarget).get("stage"));
    if (next === stage) return;
    start(async () => {
      const r = await moveStageAction(id, next);
      if (r.ok) toast.success(`Moved to ${STAGE_LABEL[next as keyof typeof STAGE_LABEL]}`);
      else toast.error(r.error);
    });
  }
  return (
    <form onSubmit={onSubmit} className="flex items-center gap-2">
      <label htmlFor={selectId} className="sr-only">
        {label}
      </label>
      <Select id={selectId} name="stage" defaultValue={stage} className="h-8 text-xs" disabled={pending}>
        {STAGES.map((s) => (
          <option key={s} value={s}>
            {STAGE_LABEL[s]}
          </option>
        ))}
      </Select>
      <Button type="submit" size="sm" variant="outline" disabled={pending}>
        {pending ? "Moving…" : "Move"}
      </Button>
    </form>
  );
}
