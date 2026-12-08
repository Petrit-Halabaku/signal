"use client";

import { useActionState } from "react";
import { Button } from "../_components/ui/button";
import { AlertIcon } from "../_components/ui/icons";
import { signIn } from "./actions";

export function SignInForm({ next }: { next: string }) {
  const [message, action, pending] = useActionState(signIn, null);
  return (
    <form action={action} className="grid gap-5">
      <input name="next" type="hidden" value={next} />
      <label className="grid gap-2 text-sm font-medium">
        Email
        <input
          name="email"
          type="email"
          autoComplete="username"
          spellCheck={false}
          className="signal-input font-normal"
          required
          maxLength={254}
        />
      </label>
      <label className="grid gap-2 text-sm font-medium">
        Password
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          className="signal-input font-normal"
          required
          maxLength={256}
        />
      </label>
      {message && (
        <p
          role="alert"
          className="flex gap-2 rounded-signal-sm bg-critical-tint px-3 py-2.5 text-sm text-critical"
        >
          <AlertIcon className="mt-px size-4 shrink-0" />
          {message}
        </p>
      )}
      <Button className="w-full" disabled={pending} pending={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
