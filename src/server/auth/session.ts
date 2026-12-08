import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { displayName } from "../../domain/registration";
import type { Database } from "../persistence/database.types";
import { localSupabaseConfig, sessionCookies, supabaseFetch } from "./config";

export async function createSessionClient() {
  const config = localSupabaseConfig();
  if (!config) return null;

  const jar = await cookies();
  return createServerClient<Database>(config.url, config.key, {
    cookieOptions: sessionCookies,
    global: { fetch: supabaseFetch },
    cookies: {
      getAll: () => jar.getAll(),
      setAll(values) {
        try {
          for (const { name, value, options } of values)
            jar.set(name, value, options);
        } catch {
          // Server Components read cookies. The proxy writes refreshed sessions.
        }
      },
    },
  });
}

export const getOperator = cache(async () => {
  await connection();
  try {
    const client = await createSessionClient();
    if (!client) return { status: "unavailable" } as const;

    const { data, error } = await client.auth.getUser();
    if (data.user && !error && !data.user.is_anonymous) {
      return {
        status: "ready",
        actor: {
          id: data.user.id,
          name: displayName(data.user.user_metadata),
          email: data.user.email ?? null,
        },
        client,
      } as const;
    }
    return {
      status:
        error && (!error.status || error.status >= 429)
          ? "unavailable"
          : "signed-out",
    } as const;
  } catch {
    return { status: "unavailable" } as const;
  }
});

export async function requireOperator(returnPath: string) {
  const session = await getOperator();
  if (session.status === "signed-out") {
    redirect(`/sign-in?${new URLSearchParams({ next: returnPath })}`);
  }
  return session;
}
