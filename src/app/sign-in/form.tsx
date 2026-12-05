"use client";

import { useActionState } from "react";
import { signIn } from "./actions";

export function SignInForm({ next }: { next: string }) {
  const [message, action, pending] = useActionState(signIn, null);
  return (
    <form action={action} className="space-y-4">
      <input name="next" type="hidden" value={next} />
      <label className="grid gap-2 text-sm font-medium">
        Email
        <input
          name="email"
          type="email"
          autoComplete="username"
          spellCheck={false}
          className="signal-input"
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
          className="signal-input"
          required
          maxLength={256}
        />
      </label>
      {message && (
        <p role="alert" className="text-sm">
          {message}
        </p>
      )}
      <button className="signal-button w-full" disabled={pending} type="submit">
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
