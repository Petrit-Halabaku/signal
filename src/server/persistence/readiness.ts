import "server-only";
import { createClient } from "@supabase/supabase-js";
import { localSupabaseConfig, supabaseFetch } from "../auth/config";
import type { Database } from "./database.types";

export async function probeReadiness() {
  const config = localSupabaseConfig();
  if (!config || !process.env.SUPABASE_SECRET_KEY) return false;
  const client = createClient<Database>(config.url, config.key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
    global: { fetch: supabaseFetch },
  });
  const { data, error } = await client
    .rpc("readiness_probe")
    .abortSignal(AbortSignal.timeout(2_000));
  return !error && data === true;
}
