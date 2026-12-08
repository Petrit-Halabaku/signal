"use server";

import { redirect } from "next/navigation";
import { issueMessages } from "../../domain/discovery";
import {
  parseRegistration,
  registrationMessages,
  type RegistrationField,
} from "../../domain/registration";
import { createSessionClient } from "../../server/auth/session";
import { returnPath } from "../sign-in/return-path";

export type RegistrationState = {
  field?: RegistrationField;
  message: string;
} | null;

export async function register(
  _previous: RegistrationState,
  formData: FormData,
): Promise<RegistrationState> {
  if (!(formData instanceof FormData))
    return { message: issueMessages.UNAVAILABLE };
  const parsed = parseRegistration({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success)
    return {
      field: parsed.field,
      message: registrationMessages[parsed.field],
    };

  const { name, email, password } = parsed.data;
  try {
    const client = await createSessionClient();
    if (!client) return { message: issueMessages.UNAVAILABLE };
    const { data, error } = await client.auth.signUp({
      email,
      password,
      options: { data: { display_name: name } },
    });
    if (error) {
      if (error.code === "user_already_exists" || error.code === "email_exists")
        return {
          field: "email",
          message:
            "An account with this email already exists. Sign in instead.",
        };
      if (error.code === "weak_password")
        return { field: "password", message: registrationMessages.password };
      if (error.code === "signup_disabled")
        return { message: "Registration is turned off for this workspace." };
      if (error.code === "email_address_invalid")
        return { field: "email", message: registrationMessages.email };
      return { message: issueMessages.UNAVAILABLE };
    }
    // With email confirmation on, Auth creates the user without a session.
    if (!data.session)
      return {
        message:
          "Your account needs email confirmation before you can sign in.",
      };
  } catch {
    return { message: issueMessages.UNAVAILABLE };
  }

  redirect(returnPath(formData.get("next")));
}
