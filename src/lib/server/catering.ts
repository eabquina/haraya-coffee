import "server-only";
import crypto from "node:crypto";
import { and, asc, desc, eq, gte, inArray, lte, notExists, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import { db, schema, type DB } from "@/db";
import { acceptanceOutcome, canRespond, computeQuote, editCreatesNewVersion, formatQuoteNumber } from "@/lib/domain/quotation";
import { manilaDateKey } from "@/lib/domain/money";
import { STAGES, type Stage } from "@/components/catering/shared";

type Tx = Parameters<Parameters<DB["transaction"]>[0]>[0];

export class CateringError extends Error {
  constructor(
    message: string,
    public code: "invalid" | "not_found" | "conflict" | "expired" = "invalid",
  ) {
    super(message);
  }
}

/* ───────────── helpers ───────────── */

export function addDaysKey(key: string, days: number): string {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function todayManila(): string {
  return manilaDateKey(new Date());
}

/** Atomic counter in app_meta. The upsert row-locks the key, so concurrent callers get distinct values. */
async function nextSeq(tx: Tx, key: string, initial: SQL): Promise<number> {
  const rows = (await tx.execute(
    sql`insert into app_meta (key, value) values (${key}, ((${initial}) + 1)::text)
        on conflict (key) do update set value = ((app_meta.value)::int + 1)::text, updated_at = now()
        returning value`,
  )) as unknown as { value: string }[];
  return Number(rows[0].value);
}

const maxSuffix = (table: string, col: string) => sql.raw(`coalesce((select max(substring(${col} from '[0-9]+$')::int) from ${table}), 0)`);

export const newToken = () => crypto.randomBytes(24).toString("base64url");

/* ───────────── packages ───────────── */

export async function listPackages(activeOnly = true) {
  const q = db().select().from(schema.cateringPackages);
  return (activeOnly ? q.where(eq(schema.cateringPackages.isActive, true)) : q).orderBy(asc(schema.cateringPackages.pricePerHead));
}

/* ───────────── public inquiry ───────────── */

export const inquirySchema = z.object({
  name: z.string().trim().min(2, "Please tell us your name.").max(120),
  email: z.string().trim().toLowerCase().email("Enter a valid email address.").max(160),
  phone: z.string().trim().min(7, "Enter a phone number we can reach.").max(40),
  company: z.string().trim().max(120).optional().or(z.literal("")),
  eventDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose the event date.").refine((v) => !Number.isNaN(new Date(`${v}T00:00:00Z`).getTime()), "Choose a valid date."),
  headcount: z.coerce.number().int("Whole numbers only.").min(10, "We cater for 10 guests or more.").max(2000),
  packageId: z.coerce.number().int().positive().optional().nullable(),
  eventType: z.string().trim().max(80).optional().or(z.literal("")),
  location: z.string().trim().min(2, "Where will the event be?").max(160),
  notes: z.string().trim().max(1500).optional().or(z.literal("")),
});
export type InquiryInput = z.infer<typeof inquirySchema>;

export function validateInquiryDate(eventDate: string): string | null {
  return eventDate >= addDaysKey(todayManila(), 3) ? null : "Please choose a date at least 3 days from today.";
}

export async function createInquiry(input: InquiryInput): Promise<{ reference: string }> {
  const d = db();
  return d.transaction(async (tx) => {
    const company = input.company?.trim() || null;
    const accountName = company ?? input.name;

    const [existingContact] = await tx
      .select({ id: schema.contacts.id, accountId: schema.contacts.accountId })
      .from(schema.contacts)
      .where(sql`lower(${schema.contacts.email}) = ${input.email}`)
      .limit(1);

    let accountId: number;
    let contactId: number;
    if (existingContact) {
      accountId = existingContact.accountId;
      contactId = existingContact.id;
    } else {
      const [found] = await tx
        .select({ id: schema.accounts.id })
        .from(schema.accounts)
        .where(and(sql`lower(${schema.accounts.name}) = ${accountName.toLowerCase()}`, sql`lower(${schema.accounts.city}) = ${input.location.toLowerCase()}`))
        .limit(1);
      accountId =
        found?.id ??
        (
          await tx
            .insert(schema.accounts)
            .values({ name: accountName, industry: company ? "Corporate" : "Individual", city: input.location, phone: input.phone })
            .returning({ id: schema.accounts.id })
        )[0].id;
      contactId = (
        await tx
          .insert(schema.contacts)
          .values({ accountId, name: input.name, email: input.email, phone: input.phone, title: company ? null : "Host" })
          .returning({ id: schema.contacts.id })
      )[0].id;
    }

    const [pkg] = input.packageId
      ? await tx.select().from(schema.cateringPackages).where(eq(schema.cateringPackages.id, input.packageId)).limit(1)
      : [];
    const [owner] = await tx
      .select({ id: schema.users.id })
      .from(schema.users)
      .where(and(eq(schema.users.role, "catering_sales"), eq(schema.users.active, true)))
      .orderBy(asc(schema.users.id))
      .limit(1);

    const seq = await nextSeq(tx, "inquiry_seq", maxSuffix("opportunities", "reference"));
    const reference = `INQ-${todayManila().slice(0, 4)}-${String(seq).padStart(5, "0")}`;
    const pax = pkg ? Math.max(input.headcount, pkg.minPax) : input.headcount;
    const noteLines = [
      `Location: ${input.location}`,
      input.eventType ? `Event type: ${input.eventType}` : null,
      pkg ? `Interested in: ${pkg.name}` : null,
      input.notes ? `Notes: ${input.notes}` : null,
    ].filter(Boolean);

    const [opp] = await tx
      .insert(schema.opportunities)
      .values({
        reference,
        accountId,
        contactId,
        ownerId: owner?.id ?? null,
        name: `${accountName} — ${input.eventType || "Catering inquiry"}`,
        stage: "lead",
        eventDate: input.eventDate,
        headcount: input.headcount,
        valueEstimate: pkg ? pax * pkg.pricePerHead : 0,
        source: "website",
        notes: noteLines.join("\n"),
      })
      .returning({ id: schema.opportunities.id });
    await tx.insert(schema.activities).values({
      opportunityId: opp.id,
      userId: null,
      kind: "note",
      body: `Inquiry received from ${input.name} (${input.email}) via the website.`,
      doneAt: new Date(),
    });
    return { reference };
  });
}

/* ───────────── pipeline & opportunity ───────────── */

export async function getPipeline() {
  const rows = await db()
    .select({
      id: schema.opportunities.id,
      reference: schema.opportunities.reference,
      name: schema.opportunities.name,
      stage: schema.opportunities.stage,
      eventDate: schema.opportunities.eventDate,
      headcount: schema.opportunities.headcount,
      value: schema.opportunities.valueEstimate,
      accountName: schema.accounts.name,
      updatedAt: schema.opportunities.updatedAt,
    })
    .from(schema.opportunities)
    .innerJoin(schema.accounts, eq(schema.accounts.id, schema.opportunities.accountId))
    .orderBy(desc(schema.opportunities.updatedAt));
  return STAGES.map((stage) => {
    const items = rows.filter((r) => r.stage === stage);
    return { stage, items, total: items.reduce((s, r) => s + r.value, 0) };
  });
}

export async function getOpportunity(id: number) {
  const d = db();
  const [opp] = await d
    .select({
      opp: schema.opportunities,
      account: schema.accounts,
      contact: schema.contacts,
      ownerName: schema.users.name,
    })
    .from(schema.opportunities)
    .innerJoin(schema.accounts, eq(schema.accounts.id, schema.opportunities.accountId))
    .leftJoin(schema.contacts, eq(schema.contacts.id, schema.opportunities.contactId))
    .leftJoin(schema.users, eq(schema.users.id, schema.opportunities.ownerId))
    .where(eq(schema.opportunities.id, id))
    .limit(1);
  if (!opp) return null;
  const [activities, quotes, orders] = await Promise.all([
    d
      .select({ a: schema.activities, userName: schema.users.name })
      .from(schema.activities)
      .leftJoin(schema.users, eq(schema.users.id, schema.activities.userId))
      .where(eq(schema.activities.opportunityId, id))
      .orderBy(desc(schema.activities.createdAt), desc(schema.activities.id)),
    d.select().from(schema.quotations).where(eq(schema.quotations.opportunityId, id)).orderBy(desc(schema.quotations.createdAt), desc(schema.quotations.id)),
    d.select().from(schema.cateringOrders).where(eq(schema.cateringOrders.opportunityId, id)),
  ]);
  return { ...opp, activities, quotes, orders };
}

export async function moveStage(userId: number, id: number, stage: string) {
  if (!(STAGES as readonly string[]).includes(stage)) throw new CateringError("Unknown stage.");
  const [row] = await db()
    .update(schema.opportunities)
    .set({ stage, updatedAt: new Date() })
    .where(eq(schema.opportunities.id, id))
    .returning({ reference: schema.opportunities.reference });
  if (!row) throw new CateringError("Opportunity not found.", "not_found");
  await db().insert(schema.activities).values({ opportunityId: id, userId, kind: "note", body: `Stage moved to ${stage}.`, doneAt: new Date() });
  return row.reference;
}

export async function addActivity(userId: number, input: { opportunityId: number; kind: string; body: string }) {
  const [row] = await db()
    .insert(schema.activities)
    .values({ opportunityId: input.opportunityId, userId, kind: input.kind, body: input.body, doneAt: input.kind === "task" ? null : new Date() })
    .returning({ id: schema.activities.id });
  await db().update(schema.opportunities).set({ updatedAt: new Date() }).where(eq(schema.opportunities.id, input.opportunityId));
  return row.id;
}

/* ───────────── quotes ───────────── */

export type QuoteLineInput = { packageId: number | null; description: string; qty: number; unitPrice: number };
export type SaveQuoteInput = {
  opportunityId: number;
  quoteId?: number | null;
  lines: QuoteLineInput[];
  discountBps: number;
  serviceChargeBps: number;
  deliveryFee: number;
  validUntil: string | null;
  notes: string | null;
  send: boolean;
};

export async function getQuote(quoteId: number) {
  const d = db();
  const [q] = await d.select().from(schema.quotations).where(eq(schema.quotations.id, quoteId)).limit(1);
  if (!q) return null;
  const lines = await d.select().from(schema.quotationLines).where(eq(schema.quotationLines.quotationId, quoteId)).orderBy(asc(schema.quotationLines.sort), asc(schema.quotationLines.id));
  return { quote: q, lines };
}

export async function saveQuote(userId: number, input: SaveQuoteInput) {
  if (input.lines.length === 0) throw new CateringError("Add at least one line.");
  const totals = computeQuote({ lines: input.lines, discountBps: input.discountBps, serviceChargeBps: input.serviceChargeBps, deliveryFee: input.deliveryFee });
  const year = Number(todayManila().slice(0, 4));

  const result = await db().transaction(async (tx) => {
    const [opp] = await tx.select().from(schema.opportunities).where(eq(schema.opportunities.id, input.opportunityId)).for("update").limit(1);
    if (!opp) throw new CateringError("Opportunity not found.", "not_found");

    const base = {
      discountBps: input.discountBps,
      serviceChargeBps: input.serviceChargeBps,
      deliveryFee: input.deliveryFee,
      subtotal: totals.subtotal,
      discountAmount: totals.discountAmount,
      serviceCharge: totals.serviceCharge,
      vat: totals.vat,
      total: totals.total,
      validUntil: input.validUntil,
      notes: input.notes,
    };
    let quoteId: number;
    let number: string;
    let version: number;
    let supersededVersion: number | null = null;

    if (input.quoteId) {
      const [cur] = await tx.select().from(schema.quotations).where(eq(schema.quotations.id, input.quoteId)).for("update").limit(1);
      if (!cur || cur.opportunityId !== opp.id) throw new CateringError("Quotation not found.", "not_found");
      if (cur.status !== "draft" && cur.status !== "sent") throw new CateringError(`A ${cur.status} quotation can't be edited. Start a new quotation instead.`, "conflict");
      number = cur.number;
      if (editCreatesNewVersion(cur.status)) {
        const [{ v }] = await tx.select({ v: sql<number>`max(${schema.quotations.version})` }).from(schema.quotations).where(eq(schema.quotations.number, cur.number));
        version = Number(v) + 1;
        await tx.update(schema.quotations).set({ status: "superseded" }).where(eq(schema.quotations.id, cur.id));
        supersededVersion = cur.version;
        quoteId = (
          await tx.insert(schema.quotations).values({ ...base, number, version, opportunityId: opp.id, status: "draft", token: newToken(), createdBy: userId }).returning({ id: schema.quotations.id })
        )[0].id;
      } else {
        version = cur.version;
        quoteId = cur.id;
        await tx.update(schema.quotations).set(base).where(eq(schema.quotations.id, cur.id));
        await tx.delete(schema.quotationLines).where(eq(schema.quotationLines.quotationId, cur.id));
      }
    } else {
      const seq = await nextSeq(tx, "quote_seq", maxSuffix("quotations", "number"));
      number = formatQuoteNumber(year, seq);
      version = 1;
      quoteId = (
        await tx.insert(schema.quotations).values({ ...base, number, version, opportunityId: opp.id, status: "draft", token: newToken(), createdBy: userId }).returning({ id: schema.quotations.id })
      )[0].id;
    }

    await tx.insert(schema.quotationLines).values(
      input.lines.map((l, i) => ({ quotationId: quoteId, packageId: l.packageId, description: l.description, qty: l.qty, unitPrice: l.unitPrice, lineTotal: l.qty * l.unitPrice, sort: i })),
    );

    let token: string | null = null;
    if (input.send) {
      token = newToken();
      await tx.update(schema.quotations).set({ status: "sent", sentAt: new Date(), token }).where(eq(schema.quotations.id, quoteId));
      const advance = opp.stage === "lead" || opp.stage === "qualified";
      await tx
        .update(schema.opportunities)
        .set({ ...(advance ? { stage: "proposal" } : {}), valueEstimate: totals.total, updatedAt: new Date() })
        .where(eq(schema.opportunities.id, opp.id));
      await tx.insert(schema.activities).values({
        opportunityId: opp.id,
        userId,
        kind: "email",
        body: `Quotation ${number} (v${version}) sent to the client${advance ? "; moved to Proposal" : ""}.`,
        doneAt: new Date(),
      });
    } else {
      await tx.update(schema.opportunities).set({ updatedAt: new Date() }).where(eq(schema.opportunities.id, opp.id));
    }
    return { quoteId, number, version, token, status: input.send ? "sent" : "draft", supersededVersion };
  });
  return result;
}

/* ───────────── public quote + response ───────────── */

export async function getQuoteDocument(by: { token: string } | { id: number }) {
  const d = db();
  const [row] = await d
    .select({ q: schema.quotations, opp: schema.opportunities, account: schema.accounts, contact: schema.contacts })
    .from(schema.quotations)
    .innerJoin(schema.opportunities, eq(schema.opportunities.id, schema.quotations.opportunityId))
    .innerJoin(schema.accounts, eq(schema.accounts.id, schema.opportunities.accountId))
    .leftJoin(schema.contacts, eq(schema.contacts.id, schema.opportunities.contactId))
    .where("token" in by ? eq(schema.quotations.token, by.token) : eq(schema.quotations.id, by.id))
    .limit(1);
  if (!row) return null;
  const lines = await d.select().from(schema.quotationLines).where(eq(schema.quotationLines.quotationId, row.q.id)).orderBy(asc(schema.quotationLines.sort), asc(schema.quotationLines.id));
  return { ...row, lines };
}

export type QuoteResponse = { ok: true; status: "accepted" | "declined"; already: boolean; orderNumber?: string; depositDue?: number } | { ok: false; error: string };

export async function respondToQuote(token: string, decision: "accept" | "decline"): Promise<QuoteResponse> {
  const today = todayManila();
  const year = Number(today.slice(0, 4));
  try {
    return await db().transaction(async (tx): Promise<QuoteResponse> => {
      const [q] = await tx.select().from(schema.quotations).where(eq(schema.quotations.token, token)).for("update").limit(1);
      if (!q) return { ok: false, error: "This quotation link isn't valid." };
      if (q.status === "accepted" || q.status === "declined") {
        const [co] = await tx.select().from(schema.cateringOrders).where(eq(schema.cateringOrders.quotationId, q.id)).limit(1);
        return { ok: true, status: q.status, already: true, orderNumber: co?.number, depositDue: co?.depositDue };
      }
      if (!canRespond(q.status)) return { ok: false, error: "This quotation has been replaced by a newer version or is not open for a response." };
      if (q.validUntil && q.validUntil < today) return { ok: false, error: "This quotation has expired. Please ask us for an updated one." };

      const [opp] = await tx.select().from(schema.opportunities).where(eq(schema.opportunities.id, q.opportunityId)).for("update").limit(1);
      const now = new Date();
      if (decision === "decline") {
        await tx.update(schema.quotations).set({ status: "declined", respondedAt: now }).where(eq(schema.quotations.id, q.id));
        await tx.update(schema.opportunities).set({ stage: "lost", updatedAt: now }).where(eq(schema.opportunities.id, opp.id));
        await tx.insert(schema.activities).values({ opportunityId: opp.id, userId: null, kind: "note", body: `Client declined quotation ${q.number} (v${q.version}).`, doneAt: now });
        return { ok: true, status: "declined", already: false };
      }

      const outcome = acceptanceOutcome(q.total);
      const [hq] = await tx.select({ id: schema.branches.id }).from(schema.branches).where(eq(schema.branches.code, "HQ")).limit(1);
      const [anyBranch] = hq ? [hq] : await tx.select({ id: schema.branches.id }).from(schema.branches).orderBy(asc(schema.branches.id)).limit(1);
      const [account] = await tx.select().from(schema.accounts).where(eq(schema.accounts.id, opp.accountId)).limit(1);
      const [{ maxQty }] = await tx.select({ maxQty: sql<number>`coalesce(max(${schema.quotationLines.qty}), 1)` }).from(schema.quotationLines).where(eq(schema.quotationLines.quotationId, q.id));
      const seq = await nextSeq(tx, "catering_seq", maxSuffix("catering_orders", "number"));
      const orderNumber = `CAT-${year}-${String(seq).padStart(4, "0")}`;

      await tx.update(schema.quotations).set({ status: "accepted", respondedAt: now }).where(eq(schema.quotations.id, q.id));
      await tx.update(schema.opportunities).set({ stage: outcome.opportunityStage, updatedAt: now }).where(eq(schema.opportunities.id, opp.id));
      await tx.insert(schema.cateringOrders).values({
        number: orderNumber,
        quotationId: q.id,
        opportunityId: opp.id,
        accountId: opp.accountId,
        branchId: anyBranch.id,
        eventDate: opp.eventDate ?? addDaysKey(today, 14),
        headcount: opp.headcount ?? Number(maxQty),
        address: account?.address ?? account?.city ?? null,
        total: q.total,
        depositDue: outcome.depositDue,
        status: "confirmed",
      });
      await tx.insert(schema.activities).values({
        opportunityId: opp.id,
        userId: null,
        kind: "note",
        body: `Client accepted quotation ${q.number} (v${q.version}). Order ${orderNumber} created; 50% deposit due.`,
        doneAt: now,
      });
      return { ok: true, status: "accepted", already: false, orderNumber, depositDue: outcome.depositDue };
    });
  } catch (e) {
    console.error("respondToQuote failed", e);
    return { ok: false, error: "Something went wrong recording your response. Please try again." };
  }
}

/* ───────────── calendar ───────────── */

export function parseMonth(raw: string | undefined): { key: string; year: number; month: number } {
  const m = raw && /^(\d{4})-(0[1-9]|1[0-2])$/.exec(raw);
  if (m) return { key: raw!, year: Number(m[1]), month: Number(m[2]) };
  const t = todayManila();
  return { key: t.slice(0, 7), year: Number(t.slice(0, 4)), month: Number(t.slice(5, 7)) };
}

export async function getCalendarEvents(year: number, month: number) {
  const d = db();
  const first = `${year}-${String(month).padStart(2, "0")}-01`;
  const last = addDaysKey(`${month === 12 ? year + 1 : year}-${String(month === 12 ? 1 : month + 1).padStart(2, "0")}-01`, -1);
  const orders = await d
    .select({
      id: schema.cateringOrders.id,
      number: schema.cateringOrders.number,
      oppId: schema.cateringOrders.opportunityId,
      eventDate: schema.cateringOrders.eventDate,
      headcount: schema.cateringOrders.headcount,
      status: schema.cateringOrders.status,
      accountName: schema.accounts.name,
    })
    .from(schema.cateringOrders)
    .innerJoin(schema.accounts, eq(schema.accounts.id, schema.cateringOrders.accountId))
    .where(and(gte(schema.cateringOrders.eventDate, first), lte(schema.cateringOrders.eventDate, last), inArray(schema.cateringOrders.status, ["confirmed", "in_prep", "delivered"])));
  const wonNoOrder = await d
    .select({
      id: schema.opportunities.id,
      number: schema.opportunities.reference,
      eventDate: schema.opportunities.eventDate,
      headcount: schema.opportunities.headcount,
      accountName: schema.accounts.name,
    })
    .from(schema.opportunities)
    .innerJoin(schema.accounts, eq(schema.accounts.id, schema.opportunities.accountId))
    .where(
      and(
        eq(schema.opportunities.stage, "won"),
        gte(schema.opportunities.eventDate, first),
        lte(schema.opportunities.eventDate, last),
        notExists(d.select({ x: sql`1` }).from(schema.cateringOrders).where(eq(schema.cateringOrders.opportunityId, schema.opportunities.id))),
      ),
    );
  type Ev = { key: string; oppId: number; date: string; label: string; ref: string; headcount: number; status: string };
  const events: Ev[] = [
    ...orders.map((o) => ({ key: `o${o.id}`, oppId: o.oppId, date: o.eventDate, label: o.accountName, ref: o.number, headcount: o.headcount, status: o.status })),
    ...wonNoOrder.filter((o) => o.eventDate).map((o) => ({ key: `w${o.id}`, oppId: o.id, date: o.eventDate!, label: o.accountName, ref: o.number, headcount: o.headcount ?? 0, status: "won" })),
  ].sort((a, b) => a.date.localeCompare(b.date));
  return { first, last, events };
}

export type { Stage };
