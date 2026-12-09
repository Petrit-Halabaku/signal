import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { defineConfig, devices } from "@playwright/test";

if (process.env.SIGNAL_REQUIRE_LOCAL_FIXTURES === "1") {
  const operators = ".local/operators.env";
  const config = ".env.local";
  if (!existsSync(operators) || !existsSync(config))
    throw new Error(
      "Fixture-backed Chromium checks require npm run seed:local.",
    );
  const credentials = parseEnv(readFileSync(operators, "utf8"));
  const database = parseEnv(readFileSync(config, "utf8"));
  if (
    database.SUPABASE_URL !== "http://127.0.0.1:55321" ||
    !database.SUPABASE_PUBLISHABLE_KEY ||
    !database.SUPABASE_SECRET_KEY ||
    !["A", "B"].every(
      (name) =>
        credentials[`SIGNAL_OPERATOR_${name}_EMAIL`] &&
        credentials[`SIGNAL_OPERATOR_${name}_PASSWORD`],
    )
  )
    throw new Error(
      "Fixture-backed Chromium checks require both synthetic operators on loopback.",
    );
}

const port = 3100;
const baseURL = `http://127.0.0.1:${port}`;
// A second server from the same build with a model engine configured but not
// approved. It shows the disabled state; no model or endpoint exists.
const disabledModelPort = 3101;
// A third server configured for the approved local model (D-32). No runtime
// or weights exist in CI, so it exercises the unavailable-runtime state.
const localModelPort = 3102;

export default defineConfig({
  testDir: "./tests/e2e",
  forbidOnly: Boolean(process.env.CI),
  reporter: "list",
  use: {
    baseURL,
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      command: `npm run start -- --hostname 127.0.0.1 --port ${port}`,
      url: baseURL,
      reuseExistingServer: false,
      timeout: 30_000,
      env: {
        SIGNAL_DRAFT_ENGINE: "fixture",
        SIGNAL_DRAFT_MODEL: "",
        SIGNAL_BLUESKY_DISCOVERY: "",
      },
    },
    {
      command: `npm run start -- --hostname 127.0.0.1 --port ${disabledModelPort}`,
      url: `http://127.0.0.1:${disabledModelPort}`,
      reuseExistingServer: false,
      timeout: 30_000,
      env: {
        SIGNAL_DRAFT_ENGINE: "model",
        SIGNAL_DRAFT_MODEL: "unapproved-local-model",
        SIGNAL_BLUESKY_DISCOVERY: "",
      },
    },
    {
      command: `npm run start -- --hostname 127.0.0.1 --port ${localModelPort}`,
      url: `http://127.0.0.1:${localModelPort}`,
      reuseExistingServer: false,
      timeout: 30_000,
      env: {
        SIGNAL_DRAFT_ENGINE: "model",
        SIGNAL_DRAFT_MODEL: "granite-4.2-3b-q4-k-m",
        SIGNAL_BLUESKY_DISCOVERY: "",
      },
    },
  ],
});
