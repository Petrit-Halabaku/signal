import { type CookieOptions } from "@supabase/ssr";

export function localSupabaseConfig() {
  const { SUPABASE_URL: url, SUPABASE_PUBLISHABLE_KEY: key } = process.env;
  if (!url || !key) return null;

  try {
    const endpoint = new URL(url);
    if (
      !new Set(["127.0.0.1", "localhost", "[::1]"]).has(endpoint.hostname) ||
      endpoint.protocol !== "http:" ||
      endpoint.origin !== url.replace(/\/$/, "")
    ) {
      return null;
    }
    return { url: endpoint.origin, key };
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
