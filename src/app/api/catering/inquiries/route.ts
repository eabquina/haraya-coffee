import { NextResponse } from "next/server";
import { createInquiry, inquirySchema, validateInquiryDate } from "@/lib/server/catering";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Send the inquiry as JSON." }, { status: 400 });
  }
  const parsed = inquirySchema.safeParse(body);
  const fields: Record<string, string> = {};
  if (!parsed.success) {
    for (const issue of parsed.error.issues) fields[String(issue.path[0] ?? "form")] ??= issue.message;
  } else {
    const dateError = validateInquiryDate(parsed.data.eventDate);
    if (dateError) fields.eventDate = dateError;
  }
  if (!parsed.success || Object.keys(fields).length > 0) {
    return NextResponse.json({ error: "Please check the highlighted fields.", fields }, { status: 400 });
  }
  try {
    const { reference } = await createInquiry(parsed.data);
    return NextResponse.json({ reference }, { status: 201 });
  } catch (e) {
    console.error("catering inquiry failed", e);
    return NextResponse.json({ error: "We couldn't save your inquiry just now. Please try again in a moment." }, { status: 500 });
  }
}
