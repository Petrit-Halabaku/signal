import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import {
  localSupabaseConfig,
  sessionCookies,
  supabaseFetch,
} from "./server/auth/config";

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const config = localSupabaseConfig();
  if (config) {
    const client = createServerClient(config.url, config.key, {
      cookieOptions: sessionCookies,
      global: { fetch: supabaseFetch },
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(values, headers) {
          for (const { name, value } of values)
            request.cookies.set(name, value);
          response = NextResponse.next({ request });
          for (const { name, value, options } of values)
            response.cookies.set(name, value, options);
          for (const [name, value] of Object.entries(headers))
            response.headers.set(name, value);
        },
      },
    });
    // The proxy only refreshes cookies. Each page and action verifies its own operator.
    try {
      await client.auth.getClaims();
    } catch {
      // Let the page or action return its controlled Auth failure state.
    }
  }
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  matcher: [
    "/sign-in",
    "/sign-up",
    "/discovery/:path*",
    "/review",
    "/history",
    "/settings",
  ],
};
