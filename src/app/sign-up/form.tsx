"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import {
  registrationLimits,
  type RegistrationField,
} from "../../domain/registration";
import { Button } from "../_components/ui/button";
import { AlertIcon } from "../_components/ui/icons";
import { register } from "./actions";

const fields: {
  name: RegistrationField;
  label: string;
  type: string;
  autoComplete: string;
  help?: string;
  maxLength: number;
  minLength?: number;
}[] = [
  {
    name: "name",
    label: "Name",
    type: "text",
    autoComplete: "name",
    maxLength: registrationLimits.nameMax,
  },
  {
    name: "email",
    label: "Email",
    type: "email",
    autoComplete: "email",
    maxLength: 254,
  },
  {
    name: "password",
    label: "Password",
    type: "password",
    autoComplete: "new-password",
    help: `At least ${registrationLimits.passwordMin} characters.`,
    minLength: registrationLimits.passwordMin,
    maxLength: registrationLimits.passwordMaxBytes,
  },
];

export function SignUpForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(register, null);
  // Controlled values survive React's form reset after an action, so a
  // refused registration keeps what the operator typed.
  const [values, setValues] = useState<Record<RegistrationField, string>>({
    name: "",
    email: "",
    password: "",
  });
  const inputs = useRef<Partial<Record<RegistrationField, HTMLInputElement>>>(
    {},
  );

  useEffect(() => {
    if (state?.field) inputs.current[state.field]?.focus();
  }, [state]);

  return (
    <form action={action} className="grid gap-5">
      <input name="next" type="hidden" value={next} />
      {fields.map((field) => {
        const invalid = state?.field === field.name;
        const describedBy =
          [field.help && `${field.name}-help`, invalid && `${field.name}-error`]
            .filter(Boolean)
            .join(" ") || undefined;
        return (
          <div key={field.name} className="grid gap-2">
            <label
              htmlFor={`register-${field.name}`}
              className="text-sm font-medium"
            >
              {field.label}
            </label>
            <input
              ref={(element) => {
                if (element) inputs.current[field.name] = element;
              }}
              id={`register-${field.name}`}
              name={field.name}
              type={field.type}
              autoComplete={field.autoComplete}
              value={values[field.name]}
              onChange={(event) =>
                setValues((current) => ({
                  ...current,
                  [field.name]: event.target.value,
                }))
              }
              spellCheck={false}
              className="signal-input"
              required
              minLength={field.minLength}
              maxLength={field.maxLength}
              aria-invalid={invalid || undefined}
              aria-describedby={describedBy}
            />
            {field.help && (
              <p id={`${field.name}-help`} className="text-sm text-muted">
                {field.help}
              </p>
            )}
            {invalid && (
              <p
                id={`${field.name}-error`}
                role="alert"
                className="flex gap-2 text-sm text-critical"
              >
                <AlertIcon className="mt-px size-4 shrink-0" />
                {state.message}
              </p>
            )}
          </div>
        );
      })}
      {state && !state.field && (
        <p
          role="alert"
          className="flex gap-2 rounded-signal-sm bg-critical-tint px-3 py-2.5 text-sm text-critical"
        >
          <AlertIcon className="mt-px size-4 shrink-0" />
          {state.message}
        </p>
      )}
      <Button className="w-full" disabled={pending} pending={pending}>
        {pending ? "Creating account…" : "Create account"}
      </Button>
    </form>
  );
}
