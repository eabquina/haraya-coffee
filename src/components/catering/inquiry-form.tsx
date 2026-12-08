"use client";

import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/input";

type Pkg = { id: number; name: string };

const EVENT_TYPES = ["Office merienda", "Meeting or training", "Coffee cart", "Birthday or celebration", "Wedding or christening", "Other"];

export function InquiryForm({ packages, minDate }: { packages: Pkg[]; minDate: string }) {
  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [reference, setReference] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setErrors({});
    setFormError(null);
    const f = new FormData(e.currentTarget);
    const str = (k: string) => String(f.get(k) ?? "").trim();
    const payload = {
      name: str("name"),
      email: str("email"),
      phone: str("phone"),
      company: str("company") || undefined,
      eventDate: str("eventDate"),
      headcount: Number(str("headcount")),
      packageId: str("packageId") ? Number(str("packageId")) : undefined,
      eventType: str("eventType") || undefined,
      location: str("location"),
      notes: str("notes") || undefined,
    };
    try {
      const res = await fetch("/api/catering/inquiries", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
      const data = await res.json().catch(() => ({}));
      if (res.status === 201) setReference(data.reference);
      else {
        setErrors(data.fields ?? {});
        setFormError(data.error ?? "Something went wrong. Please try again.");
      }
    } catch {
      setFormError("We couldn't reach the server. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  if (reference) {
    return (
      <div role="status" className="grid gap-3 rounded-lg border border-leaf/30 bg-leaf-soft p-6 text-roast">
        <CheckCircle2 className="size-8 text-leaf" aria-hidden />
        <h3 className="text-xl font-semibold">Thank you, we have your inquiry.</h3>
        <p className="text-sm">
          Your reference is <strong className="font-mono">{reference}</strong>. We&apos;ll reply within one business day with a quotation or a few questions.
        </p>
      </div>
    );
  }

  const invalid = (k: string) => (errors[k] ? true : undefined);
  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4 rounded-lg border border-border bg-surface p-5 sm:p-6" aria-describedby={formError ? "inq-error" : undefined}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Your name" htmlFor="name" error={errors.name}>
          <Input id="name" name="name" autoComplete="name" required aria-invalid={invalid("name")} />
        </Field>
        <Field label="Company (optional)" htmlFor="company" error={errors.company}>
          <Input id="company" name="company" autoComplete="organization" />
        </Field>
        <Field label="Email" htmlFor="email" error={errors.email}>
          <Input id="email" name="email" type="email" autoComplete="email" required aria-invalid={invalid("email")} />
        </Field>
        <Field label="Phone" htmlFor="phone" error={errors.phone}>
          <Input id="phone" name="phone" type="tel" autoComplete="tel" required aria-invalid={invalid("phone")} />
        </Field>
        <Field label="Event date" htmlFor="eventDate" hint="At least 3 days from today." error={errors.eventDate}>
          <Input id="eventDate" name="eventDate" type="date" min={minDate} required aria-invalid={invalid("eventDate")} />
        </Field>
        <Field label="Number of guests" htmlFor="headcount" hint="Minimum 10." error={errors.headcount}>
          <Input id="headcount" name="headcount" type="number" inputMode="numeric" min={10} required aria-invalid={invalid("headcount")} />
        </Field>
        <Field label="Package (optional)" htmlFor="packageId" error={errors.packageId}>
          <Select id="packageId" name="packageId" defaultValue="">
            <option value="">Not sure yet</option>
            {packages.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Type of event (optional)" htmlFor="eventType">
          <Select id="eventType" name="eventType" defaultValue="">
            <option value="">Choose one</option>
            {EVENT_TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </Select>
        </Field>
      </div>
      <Field label="Event location or city" htmlFor="location" error={errors.location}>
        <Input id="location" name="location" placeholder="e.g. Ortigas, Pasig" required aria-invalid={invalid("location")} />
      </Field>
      <Field label="Anything we should know? (optional)" htmlFor="notes" hint="Dietary needs, venue access, preferred drinks." error={errors.notes}>
        <Textarea id="notes" name="notes" maxLength={1500} />
      </Field>
      <div aria-live="polite">
        {formError ? (
          <p id="inq-error" role="alert" className="rounded-md bg-danger-soft px-3 py-2 text-sm text-danger">
            {formError}
          </p>
        ) : null}
      </div>
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Sending…" : "Send inquiry"}
      </Button>
      <p className="text-xs text-bean">We&apos;ll use your details only to reply about this event.</p>
    </form>
  );
}
