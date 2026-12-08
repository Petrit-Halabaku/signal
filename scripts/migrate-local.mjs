import { execFileSync, spawnSync } from "node:child_process";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { cli, cliEnv as env, root } from "./local-stack.mjs";
import { filesForCli } from "./migration-files.mjs";
import { parseArgs } from "node:util";

const supabase = join(root, "supabase");
const migrations = join(supabase, "migrations");

function localStackId(name) {
  const status = JSON.parse(
    execFileSync(cli, ["status", "--stack", name, "--output-format", "json"], {
      cwd: root,
      env,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      timeout: 15_000,
    }),
  );
  if (
    status.runtime !== "native" ||
    status.readiness !== "ready" ||
    status.endpoints?.["database.sql"]?.address !== "127.0.0.1" ||
    !/^[a-f0-9]{64}$/.test(status.identity?.id ?? "") ||
    realpathSync(status.identity.project_root) !== realpathSync(root)
  ) {
    throw new Error(
      "Start a native SIGNAL stack on loopback before running migrations.",
    );
  }
  return status.identity.id;
}

try {
  const { values } = parseArgs({
    options: {
      stack: { type: "string", default: "signal-loopback" },
      list: { type: "boolean" },
    },
  });
  const files = filesForCli();
  const stackId = localStackId(values.stack);
  const workdir = mkdtempSync(join(tmpdir(), "signal-migrations-"));
  try {
    const projection = join(workdir, "supabase");
    mkdirSync(join(projection, "migrations"), { recursive: true });
    copyFileSync(
      join(supabase, "config.jsonc"),
      join(projection, "config.jsonc"),
    );
    copyFileSync(
      join(supabase, "supabase.lock"),
      join(projection, "supabase.lock"),
    );
    for (const { filename, cliFilename } of files) {
      copyFileSync(
        join(migrations, filename),
        join(projection, "migrations", cliFilename),
      );
    }
    const command = values.list ? "list" : "up";
    const result = spawnSync(
      cli,
      ["--workdir", workdir, "migration", command, "--stack", stackId],
      { cwd: root, env, stdio: "inherit" },
    );
    process.exitCode = result.status ?? 1;
  } finally {
    rmSync(workdir, { recursive: true, force: true });
  }
} catch (error) {
  process.stderr.write(
    `${error instanceof Error ? error.message : "Local migration command failed."}\n`,
  );
  process.exitCode = 1;
}
