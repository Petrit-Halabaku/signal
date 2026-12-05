"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { issueMessages } from "../../domain/discovery";
import { createSessionClient, getOperator } from "../../server/auth/session";
import { returnPath } from "./return-path";

const credentials = z.object({
  email: z.string().trim().max(254).pipe(z.email()),
  password: z.string().min(1).max(256),
});

export async function signIn(
  _previous: string | null,
  formData: FormData,
): Promise<string | null> {
  if (!(formData instanceof FormData))
    return "Enter the email and password for a local operator.";
  const parsed = credentials.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success)
    return "Enter the email and password for a local operator.";

  try {
    const client = await createSessionClient();
    if (!client) return issueMessages.UNAVAILABLE;
    const { error } = await client.auth.signInWithPassword(parsed.data);
    if (error)
      return error.status && error.status < 500
        ? "Sign-in failed. Check the local operator email and password and try again."
        : issueMessages.UNAVAILABLE;
  } catch {
    return issueMessages.UNAVAILABLE;
  }

  redirect(returnPath(formData.get("next")));
}

export async function signOut() {
  const session = await getOperator();
  if (session.status === "ready")
    await session.client.auth.signOut({ scope: "local" });
  redirect("/sign-in");
}
