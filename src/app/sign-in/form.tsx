"use client";

import { useActionState } from "react";
import { Button } from "../_components/ui/button";
import { AlertIcon } from "../_components/ui/icons";
import { PasswordInput } from "../_components/ui/password-input";
import { signIn } from "./actions";

export function SignInForm({ next }: { next: string }) {
  const [message, action, pending] = useActionState(signIn, null);
  return (
    <form action={action} className="grid gap-5">
      <input name="next" type="hidden" value={next} />
      <label className="signal-field">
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
      <div className="grid gap-2">
        <label
          htmlFor="sign-in-password"
          className="text-[0.8125rem] font-medium tracking-[-0.005em]"
        >
          Password
        </label>
        <PasswordInput
          id="sign-in-password"
          name="password"
          autoComplete="current-password"
          required
          maxLength={256}
        />
      </div>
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
