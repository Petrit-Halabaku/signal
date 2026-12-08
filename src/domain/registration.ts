import { z } from "zod";

export const registrationLimits = {
  nameMax: 80,
  passwordMin: 12,
  // bcrypt, which Supabase Auth uses, reads at most 72 bytes of a password.
  passwordMaxBytes: 72,
} as const;

export type RegistrationField = "name" | "email" | "password";

export const registrationMessages: Record<RegistrationField, string> = {
  name: `Enter your name, up to ${registrationLimits.nameMax} characters.`,
  email: "Enter a valid email address.",
  password: `Use at least ${registrationLimits.passwordMin} characters and no more than ${registrationLimits.passwordMaxBytes} bytes.`,
};

// Control characters would let a stored name break layouts or logs.
const controlCharacters = /\p{Cc}/u;

export const registration = z.object({
  name: z
    .string()
    .trim()
    .min(1)
    .max(registrationLimits.nameMax)
    .refine((name) => !controlCharacters.test(name)),
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  password: z
    .string()
    .min(registrationLimits.passwordMin)
    .refine(
      (password) =>
        new TextEncoder().encode(password).length <=
        registrationLimits.passwordMaxBytes,
    ),
});

export type Registration = z.infer<typeof registration>;

// Returns the first invalid field in form order, so the form can focus it.
export function parseRegistration(
  input: Record<RegistrationField, unknown>,
):
  | { success: true; data: Registration }
  | { success: false; field: RegistrationField } {
  const parsed = registration.safeParse(input);
  if (parsed.success) return { success: true, data: parsed.data };
  const invalid = new Set(parsed.error.issues.map(({ path }) => path[0]));
  const field = (["name", "email", "password"] as const).find((key) =>
    invalid.has(key),
  )!;
  return { success: false, field };
}

// The operator's display name, read from Auth user metadata written at
// registration. Seeded operators have none.
export function displayName(metadata: unknown): string | null {
  if (typeof metadata !== "object" || metadata === null) return null;
  const value = (metadata as Record<string, unknown>).display_name;
  if (typeof value !== "string") return null;
  const name = value.trim();
  return name && name.length <= registrationLimits.nameMax ? name : null;
}
