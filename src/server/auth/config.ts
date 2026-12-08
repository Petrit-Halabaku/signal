import { type CookieOptions } from "@supabase/ssr";

const loopbackHosts = new Set(["127.0.0.1", "localhost", "[::1]"]);
// A Supabase project API origin: https://<20-character project ref>.supabase.co
const hostedProject = /^https:\/\/[a-z0-9]{20}\.supabase\.co$/;

// Returns the Supabase API origin and publishable key the app may use, or
// null. The default is loopback only. A hosted project is accepted only when
// SIGNAL_SUPABASE_TARGET=hosted is set explicitly (D-36), so a stray URL in
// the environment can never send data off the machine.
export function localSupabaseConfig() {
  const {
    SUPABASE_URL: url,
    SUPABASE_PUBLISHABLE_KEY: key,
    SIGNAL_SUPABASE_TARGET: target,
  } = process.env;
  if (!url || !key) return null;

  try {
    const endpoint = new URL(url);
    if (endpoint.origin !== url.replace(/\/$/, "")) return null;
    if (loopbackHosts.has(endpoint.hostname) && endpoint.protocol === "http:")
      return { url: endpoint.origin, key };
    if (target === "hosted" && hostedProject.test(endpoint.origin))
      return { url: endpoint.origin, key };
    return null;
  } catch {
    return null;
  }
}

export const sessionCookies = {
  httpOnly: true,
  sameSite: "lax",
  path: "/",
} satisfies CookieOptions;

export const supabaseFetch: typeof fetch = (input, init) => {
  const deadline = AbortSignal.timeout(5_000);
  const signal = init?.signal
    ? AbortSignal.any([init.signal, deadline])
    : deadline;
  return fetch(input, {
    ...init,
    signal,
    cache: "no-store",
    redirect: "error",
  });
};
