"use client";

import { useActionState } from "react";
import { loginAction, type LoginState } from "../../actions";
import { Button } from "@/components/ui/button";
import { Input, Field } from "@/components/ui/input";

export function LoginForm({ disabled }: { disabled?: boolean }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(loginAction, undefined);
  return (
    <form action={action} className="grid gap-4">
      <Field label="Work email" htmlFor="email">
        <Input id="email" name="email" type="email" autoComplete="username" required disabled={disabled} placeholder="you@haraya.example" />
      </Field>
      <Field label="Password" htmlFor="password">
        <Input id="password" name="password" type="password" autoComplete="current-password" required disabled={disabled} />
      </Field>
      {state?.error ? (
        <p role="alert" className="rounded-md bg-danger-soft px-3 py-2 text-sm text-danger">
          {state.error}
        </p>
      ) : null}
      <Button type="submit" disabled={pending || disabled}>
        {pending ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
