import { spawnSync } from "node:child_process";
import { expect, it } from "vitest";

it("refuses a non-loopback environment before invoking a CLI or disclosing input", () => {
  const endpoint = "https://external.invalid";
  const result = spawnSync(
    process.execPath,
    [
      "scripts/retention-local.mjs",
      "--owner",
      "c8fd7b35-f382-4f17-900d-2ba6456d8323",
      "--execute",
    ],
    {
      env: {
        ...process.env,
        SUPABASE_URL: endpoint,
        SIGNAL_SUPABASE_BIN: "/invalid/supabase",
      },
      encoding: "utf8",
    },
  );
  expect(result.status).toBe(1);
  expect(result.stdout).toBe("");
  expect(result.stderr.trim()).toBe(
    "A ready native SIGNAL loopback stack is required.",
  );
});

it.each([
  ["--owner", "secret-invalid-owner"],
  ["--remote", "secret-invalid-target"],
])("rejects unsupported arguments without echoing them (%s)", (...args) => {
  const result = spawnSync(
    process.execPath,
    ["scripts/retention-local.mjs", ...args],
    { encoding: "utf8" },
  );
  expect(result.status).toBe(1);
  expect(result.stdout).toBe("");
  expect(result.stderr).not.toMatch(/secret-invalid/);
});
