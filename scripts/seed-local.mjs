import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  writeFileSync,
} from "node:fs";
import process from "node:process";
import { parseEnv } from "node:util";
import { createClient } from "@supabase/supabase-js";

const appConfig = ".env.local";
const operatorConfig = ".local/operators.env";
const operatorNames = ["A", "B"];
const clientOptions = {
  auth: { persistSession: false, autoRefreshToken: false },
};

function localStatus() {
  try {
    const status = execFileSync(
      process.env.SIGNAL_SUPABASE_BIN || "supabase",
      ["status", "--stack", "signal-loopback", "--output-format", "json"],
      {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
        timeout: 15_000,
        env: {
          ...process.env,
          SUPABASE_TELEMETRY_DISABLED: "1",
          SUPABASE_NO_UPDATE_NOTIFIER: "1",
        },
      },
    );
    const { identity, runtime, env } = JSON.parse(status);
    if (
      runtime !== "native" ||
      realpathSync(identity.project_root) !== realpathSync(process.cwd()) ||
      env.API_URL !== "http://127.0.0.1:55321" ||
      !env.PUBLISHABLE_KEY?.startsWith("sb_publishable_") ||
      !env.SECRET_KEY?.startsWith("sb_secret_")
    ) {
      throw new Error();
    }
    return {
      SUPABASE_URL: env.API_URL,
      SUPABASE_PUBLISHABLE_KEY: env.PUBLISHABLE_KEY,
      SUPABASE_SECRET_KEY: env.SECRET_KEY,
    };
  } catch {
    throw new Error(
      "Start the SIGNAL loopback native stack with Supabase CLI v3.5.0 before seeding.",
    );
  }
}

function writeConfig(path, values) {
  writeFileSync(
    path,
    Object.entries(values)
      .map(([key, value]) => `${key}=${JSON.stringify(value)}\n`)
      .join(""),
    { flag: "wx", mode: 0o600 },
  );
}

async function seed() {
  const local = localStatus();
  if (existsSync(appConfig)) {
    const existing = parseEnv(readFileSync(appConfig, "utf8"));
    if (
      !Object.entries(local).every(([key, value]) => existing[key] === value)
    ) {
      throw new Error(
        ".env.local already exists with different Supabase settings. Preserve it and reconcile its SIGNAL settings before seeding.",
      );
    }
  } else {
    writeConfig(appConfig, local);
  }

  const proposed = Object.fromEntries(
    operatorNames.flatMap((name) => [
      [
        `SIGNAL_OPERATOR_${name}_EMAIL`,
        `operator-${name.toLowerCase()}@signal.example.com`,
      ],
      [
        `SIGNAL_OPERATOR_${name}_PASSWORD`,
        randomBytes(24).toString("base64url"),
      ],
    ]),
  );
  mkdirSync(".local", { recursive: true, mode: 0o700 });
  if (!existsSync(operatorConfig)) writeConfig(operatorConfig, proposed);
  const operators = parseEnv(readFileSync(operatorConfig, "utf8"));
  const admin = createClient(
    local.SUPABASE_URL,
    local.SUPABASE_SECRET_KEY,
    clientOptions,
  );

  for (const name of operatorNames) {
    const email = operators[`SIGNAL_OPERATOR_${name}_EMAIL`];
    const password = operators[`SIGNAL_OPERATOR_${name}_PASSWORD`];
    if (email !== proposed[`SIGNAL_OPERATOR_${name}_EMAIL`] || !password) {
      throw new Error(
        "The ignored operator file must contain the two generated synthetic accounts.",
      );
    }

    const reader = createClient(
      local.SUPABASE_URL,
      local.SUPABASE_PUBLISHABLE_KEY,
      clientOptions,
    );
    const existing = await reader.auth.signInWithPassword({ email, password });
    if (existing.data.user) continue;
    if (existing.error?.code !== "invalid_credentials")
      throw new Error(`Could not verify synthetic operator ${name}.`);

    const created = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (created.error)
      throw new Error(
        `Could not seed synthetic operator ${name}. The local account may already have different credentials.`,
      );
    const signedIn = await reader.auth.signInWithPassword({ email, password });
    if (signedIn.error || !signedIn.data.user)
      throw new Error(`Could not sign in as synthetic operator ${name}.`);
  }
  process.stdout.write(
    "Verified two synthetic operators. Credentials are in .local/operators.env.\n",
  );
}

try {
  await seed();
} catch (error) {
  process.stderr.write(
    `${error instanceof Error ? error.message : "Local seeding failed."}\n`,
  );
  process.exitCode = 1;
}
