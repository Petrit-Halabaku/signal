import { afterEach, describe, expect, test, vi } from "vitest";
import { localSupabaseConfig } from "../../src/server/auth/config";

const hosted = "https://abcdefghijklmnopqrst.supabase.co";

function configure(url: string, target?: string) {
  vi.stubEnv("SUPABASE_URL", url);
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
  vi.stubEnv("SIGNAL_SUPABASE_TARGET", target ?? "");
}

afterEach(() => vi.unstubAllEnvs());

describe("localSupabaseConfig", () => {
  test.each([
    "http://127.0.0.1:55321",
    "http://localhost:55321",
    "http://[::1]:55321",
  ])("accepts loopback %s without opting in", (url) => {
    configure(url);
    expect(localSupabaseConfig()).toEqual({
      url,
      key: "sb_publishable_test",
    });
  });

  test("refuses a hosted project unless SIGNAL_SUPABASE_TARGET=hosted", () => {
    configure(hosted);
    expect(localSupabaseConfig()).toBeNull();
    configure(hosted, "local");
    expect(localSupabaseConfig()).toBeNull();
  });

  test("accepts a hosted project origin when opted in", () => {
    configure(`${hosted}/`, "hosted");
    expect(localSupabaseConfig()).toEqual({
      url: hosted,
      key: "sb_publishable_test",
    });
  });

  test.each([
    ["plain HTTP", "http://abcdefghijklmnopqrst.supabase.co"],
    [
      "a lookalike host",
      "https://abcdefghijklmnopqrst.supabase.co.example.com",
    ],
    ["a short project ref", "https://abc.supabase.co"],
    ["another domain", "https://abcdefghijklmnopqrst.supabase.com"],
    ["a path", `${hosted}/rest/v1`],
    ["a port", `${hosted}:8443`],
    ["credentials", "https://user:pass@abcdefghijklmnopqrst.supabase.co"],
  ])("refuses %s even when opted in", (_label, url) => {
    configure(url, "hosted");
    expect(localSupabaseConfig()).toBeNull();
  });

  test("refuses HTTPS on loopback and a missing key", () => {
    configure("https://127.0.0.1:55321");
    expect(localSupabaseConfig()).toBeNull();
    configure("http://127.0.0.1:55321");
    vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "");
    expect(localSupabaseConfig()).toBeNull();
  });
});
