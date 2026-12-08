"use server";

import { revalidatePath } from "next/cache";
import { audit } from "@/lib/auth";
import { respondToQuote, type QuoteResponse } from "@/lib/server/catering";

export async function respondAction(token: string, decision: "accept" | "decline"): Promise<QuoteResponse> {
  if (typeof token !== "string" || token.length < 20 || token.length > 80 || (decision !== "accept" && decision !== "decline")) {
    return { ok: false, error: "This quotation link isn't valid." };
  }
  const r = await respondToQuote(token, decision);
  if (r.ok && !r.already) {
    await audit(null, decision === "accept" ? "quotation.accepted" : "quotation.declined", "quotation", token.slice(0, 6), { orderNumber: r.orderNumber });
    revalidatePath("/admin/catering");
  }
  revalidatePath(`/q/${token}`);
  return r;
}
