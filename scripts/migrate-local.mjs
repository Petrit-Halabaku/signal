import { execFileSync, spawnSync } from "node:child_process";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  realpathSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { fileURLToPath, URL } from "node:url";
import { parseArgs } from "node:util";

const root = fileURLToPath(new URL("../", import.meta.url));
const supabase = join(root, "supabase");
const migrations = join(supabase, "migrations");
const cli = process.env.SIGNAL_SUPABASE_BIN || "supabase";
const env = {
  ...process.env,
  SUPABASE_TELEMETRY_DISABLED: "1",
  SUPABASE_NO_UPDATE_NOTIFIER: "1",
};

function migrationVersion(date, sequence) {
  // Preserve the IDs already applied to the original local fixture database.
  if (date === "20261204" && sequence === 1) return "20261204224538";
  if (date === "20261204" && sequence === 2) return "20261204224620";

  // Order any later files from that day after the bootstrap pair.
  const offset = date === "20261204" ? 22 * 3600 + 46 * 60 + 18 : 0;
  const elapsed = offset + sequence;
  const time = [
    Math.floor(elapsed / 3600),
    Math.floor(elapsed / 60) % 60,
    elapsed % 60,
  ];
  return date + time.map((part) => String(part).padStart(2, "0")).join("");
}

function filesForCli() {
  let previousDate;
  let sequence = 0;
  return readdirSync(migrations)
    .filter((filename) => filename.endsWith(".sql"))
    .sort()
    .map((filename) => {
      const match = /^(\d{8})_(\d{3})_([a-z0-9]+(?:_[a-z0-9]+)*)\.sql$/.exec(
        filename,
      );
      if (!match)
        throw new Error(
          `Expected YYYYMMDD_NNN_description.sql for ${filename}.`,
        );
      const [, date, ordinal, name] = match;
      if (date !== previousDate) sequence = 0;
      previousDate = date;
      sequence += 1;
      if (Number(ordinal) !== sequence) {
        throw new Error(
          `Expected migration ${String(sequence).padStart(3, "0")} for ${date}. Check ${filename}.`,
        );
      }
      return {
        filename,
        cliFilename: `${migrationVersion(date, sequence)}_${name}.sql`,
      };
    });
}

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
