"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { audit, requireArea } from "@/lib/auth";
import { addActivity, CateringError, moveStage, saveQuote } from "@/lib/server/catering";
import { ACTIVITY_KINDS, STAGES } from "@/components/catering/shared";

export type ActionResult<T = object> = ({ ok: true } & T) | { ok: false; error: string };

function fail(e: unknown): { ok: false; error: string } {
  if (e instanceof CateringError) return { ok: false, error: e.message };
  console.error(e);
  return { ok: false, error: "Something went wrong. Please try again." };
}

export async function moveStageAction(id: number, stage: string): Promise<ActionResult> {
  const user = await requireArea("catering");
  if (!Number.isInteger(id) || !(STAGES as readonly string[]).includes(stage)) return { ok: false, error: "Unknown stage." };
  try {
    const reference = await moveStage(user.id, id, stage);
    await audit(user.id, "opportunity.stage_moved", "opportunity", reference, { stage });
    revalidatePath("/admin/catering");
    revalidatePath(`/admin/catering/${id}`);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

const activitySchema = z.object({
  opportunityId: z.number().int().positive(),
  kind: z.enum(ACTIVITY_KINDS),
  body: z.string().trim().min(2, "Write a short note.").max(1000),
});

export async function logActivityAction(input: z.input<typeof activitySchema>): Promise<ActionResult> {
  const user = await requireArea("catering");
  const parsed = activitySchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  try {
    const id = await addActivity(user.id, parsed.data);
    await audit(user.id, "activity.logged", "opportunity", parsed.data.opportunityId, { activityId: id, kind: parsed.data.kind });
    revalidatePath(`/admin/catering/${parsed.data.opportunityId}`);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

const quoteSchema = z.object({
  opportunityId: z.number().int().positive(),
  quoteId: z.number().int().positive().nullable().optional(),
  lines: z
    .array(
      z.object({
        packageId: z.number().int().positive().nullable(),
        description: z.string().trim().min(1, "Every line needs a description.").max(200),
        qty: z.number().int().min(1, "Quantity must be at least 1.").max(100000),
        unitPrice: z.number().int().min(0, "Price can't be negative.").max(100_000_000),
      }),
    )
    .min(1, "Add at least one line.")
    .max(40),
  discountBps: z.number().int().min(0).max(10000),
  serviceChargeBps: z.number().int().min(0).max(3000),
  deliveryFee: z.number().int().min(0).max(100_000_000),
  validUntil: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a valid-until date.").nullable(),
  notes: z.string().trim().max(1500).nullable(),
});

export async function saveQuoteAction(input: z.input<typeof quoteSchema>, send: boolean): Promise<ActionResult<{ quoteId: number; number: string; version: number; status: string; token: string | null; supersededVersion: number | null }>> {
  const user = await requireArea("catering");
  const parsed = quoteSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  if (send && !parsed.data.validUntil) return { ok: false, error: "Set a valid-until date before sending." };
  try {
    const r = await saveQuote(user.id, { ...parsed.data, send });
    await audit(user.id, send ? "quotation.sent" : "quotation.saved", "quotation", r.number, { version: r.version, quoteId: r.quoteId });
    revalidatePath("/admin/catering");
    revalidatePath(`/admin/catering/${parsed.data.opportunityId}`);
    return { ok: true, ...r };
  } catch (e) {
    return fail(e);
  }
}
