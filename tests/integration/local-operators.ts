import { randomBytes, randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { localSupabaseConfig } from "../../src/server/auth/config";
import type { Database } from "../../src/server/persistence/database.types";
import { serviceClient } from "../../src/server/persistence/discovery";

type Client = SupabaseClient<Database>;
export type Operator = { id: string; client: Client };

export function localOperators() {
  const config = localSupabaseConfig();
  const writer = serviceClient();
  if (!config || !writer)
    throw new Error("Run the local Supabase seed before integration tests.");
  const createdUsers: string[] = [];
  const anonymous = () =>
    createClient<Database>(config.url, config.key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

  return {
    writer,
    anonymous,
    async createOperator(): Promise<Operator> {
      const credentials = {
        email: `test-${randomUUID()}@signal.example.com`,
        password: randomBytes(24).toString("base64url"),
      };
      const created = await writer.auth.admin.createUser({
        ...credentials,
        email_confirm: true,
      });
      if (created.error)
        throw new Error(
          `Fixture creation failed (${created.error.code ?? created.error.status}).`,
        );
      createdUsers.push(created.data.user.id);
      const client = anonymous();
      const signedIn = await client.auth.signInWithPassword(credentials);
      if (signedIn.error)
        throw new Error(
          `Fixture sign-in failed (${signedIn.error.code ?? signedIn.error.status}).`,
        );
      return { id: signedIn.data.user.id, client };
    },
    async cleanup() {
      const results = await Promise.allSettled(
        createdUsers.splice(0).map((id) => writer.auth.admin.deleteUser(id)),
      );
      if (
        results.some(
          (result) => result.status === "rejected" || result.value.error,
        )
      ) {
        throw new Error("Temporary test operator cleanup failed.");
      }
    },
  };
}
