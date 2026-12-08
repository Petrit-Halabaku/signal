import { randomBytes, randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { expect, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

const fixturePath = ".local/operators.env";
export const operators = existsSync(fixturePath)
  ? parseEnv(readFileSync(fixturePath, "utf8"))
  : null;

export async function signIn(
  page: Page,
  operator: "A" | "B" | { email: string; password: string },
) {
  const email =
    typeof operator === "string"
      ? operators?.[`SIGNAL_OPERATOR_${operator}_EMAIL`]
      : operator.email;
  const password =
    typeof operator === "string"
      ? operators?.[`SIGNAL_OPERATOR_${operator}_PASSWORD`]
      : operator.password;
  if (!email || !password)
    throw new Error("Missing local test operator configuration.");
  const emailInput = page.getByLabel("Email", { exact: true });
  const passwordInput = page.getByLabel("Password", { exact: true });
  await expect(emailInput).toBeVisible();
  await expect(passwordInput).toBeVisible();
  try {
    await emailInput.fill(email);
    await passwordInput.fill(password);
  } catch {
    throw new Error("Could not enter the generated fixture credentials.");
  }
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

export async function temporaryOperator() {
  const config = parseEnv(readFileSync(".env.local", "utf8"));
  if (
    config.SUPABASE_URL !== "http://127.0.0.1:55321" ||
    !config.SUPABASE_SECRET_KEY
  )
    throw new Error(
      "Run browser workflow tests on the local SIGNAL Supabase stack.",
    );
  const admin = createClient(config.SUPABASE_URL, config.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const credentials = {
    email: `browser-${randomUUID()}@signal.example.com`,
    password: randomBytes(24).toString("base64url"),
  };
  const { data, error } = await admin.auth.admin.createUser({
    ...credentials,
    email_confirm: true,
  });
  if (error)
    throw new Error("Could not create the temporary browser operator.");
  return {
    credentials,
    async cleanup() {
      const deletion = await admin.auth.admin.deleteUser(data.user.id);
      expect(deletion.error).toBeNull();
    },
  };
}

// Deletes an operator created through the registration form.
export async function deleteOperatorByEmail(email: string) {
  const config = parseEnv(readFileSync(".env.local", "utf8"));
  if (
    config.SUPABASE_URL !== "http://127.0.0.1:55321" ||
    !config.SUPABASE_SECRET_KEY
  )
    throw new Error(
      "Run browser workflow tests on the local SIGNAL Supabase stack.",
    );
  const admin = createClient(config.SUPABASE_URL, config.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await admin.auth.admin.listUsers({ perPage: 1000 });
  expect(error).toBeNull();
  const user = data.users.find((candidate) => candidate.email === email);
  if (user) {
    const deletion = await admin.auth.admin.deleteUser(user.id);
    expect(deletion.error).toBeNull();
  }
}
