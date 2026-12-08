"use client";

import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/input";
import { ROLES, ROLE_LABEL } from "@/lib/rbac";
import { createUserAction, setUserActiveAction } from "@/app/admin/(app)/users/actions";

export function ActiveToggle({ id, active, name }: { id: number; active: boolean; name: string }) {
  const [pending, start] = React.useTransition();
  return (
    <Button
      size="sm"
      variant={active ? "outline" : "leaf"}
      disabled={pending}
      onClick={() => {
        if (active && !window.confirm(`Deactivate ${name}? They will be signed out.`)) return;
        start(async () => {
          const r = await setUserActiveAction(id, !active);
          if (r.ok) toast.success(r.message);
          else toast.error(r.error);
        });
      }}
    >
      {active ? "Deactivate" : "Reactivate"}
    </Button>
  );
}

export function NewUserForm({ branches }: { branches: { id: number; code: string; name: string }[] }) {
  const [open, setOpen] = React.useState(false);
  const [pending, start] = React.useTransition();
  const [f, setF] = React.useState({ name: "", email: "", role: "cashier", branchId: "" });
  const [created, setCreated] = React.useState<{ email: string; password: string } | null>(null);
  const needsBranch = f.role === "branch_manager" || f.role === "cashier";

  return (
    <div className="grid gap-4">
      {created ? (
        <div role="status" className="rounded-lg border border-leaf/30 bg-leaf-soft p-4 text-sm">
          <p className="font-medium text-roast">Account created for {created.email}.</p>
          <p className="mt-1 text-roast">
            Temporary password: <code className="rounded bg-surface px-2 py-0.5 font-mono text-base select-all">{created.password}</code>
          </p>
          <p className="mt-1 text-bean">This is the only time it is shown. Pass it on now; it can&apos;t be looked up later.</p>
          <Button size="sm" variant="outline" className="mt-3" onClick={() => setCreated(null)}>
            I&apos;ve copied it
          </Button>
        </div>
      ) : null}
      {!open ? (
        <div>
          <Button variant="outline" onClick={() => setOpen(true)}>
            Add a user
          </Button>
        </div>
      ) : (
        <form
          className="grid gap-3 rounded-lg border border-border bg-surface p-4 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => {
              const r = await createUserAction({ name: f.name, email: f.email, role: f.role, branchId: needsBranch && f.branchId ? Number(f.branchId) : null });
              if (r.ok) {
                toast.success(r.message);
                setCreated({ email: r.email, password: r.password });
                setF({ name: "", email: "", role: "cashier", branchId: "" });
                setOpen(false);
              } else toast.error(r.error);
            });
          }}
        >
          <Field label="Name" htmlFor="nu-name">
            <Input id="nu-name" required maxLength={80} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          </Field>
          <Field label="Email" htmlFor="nu-email" hint="Must end in @haraya.example">
            <Input id="nu-email" type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
          </Field>
          <Field label="Role" htmlFor="nu-role">
            <Select id="nu-role" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABEL[r]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Branch" htmlFor="nu-branch" hint={needsBranch ? "Required for this role." : "Not used for this role."}>
            <Select id="nu-branch" value={f.branchId} required={needsBranch} disabled={!needsBranch} onChange={(e) => setF({ ...f, branchId: e.target.value })}>
              <option value="">Choose branch…</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.code} · {b.name}
                </option>
              ))}
            </Select>
          </Field>
          <div className="flex gap-2 sm:col-span-2">
            <Button type="submit" disabled={pending}>
              {pending ? "Creating…" : "Create user"}
            </Button>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
