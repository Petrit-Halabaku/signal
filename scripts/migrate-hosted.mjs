// Applies supabase/migrations to a hosted Supabase project (D-36). It reads
// the connection from the ignored .local/hosted-db.env, records versions in
// supabase_migrations.schema_migrations like the Supabase CLI, applies each
// pending file in its own transaction and stops at the first error.
//
//   npm run db:migrate:hosted -- --list   show applied and pending files
//   npm run db:migrate:hosted -- --yes    apply pending files
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { URL } from "node:url";
import { parseArgs, parseEnv } from "node:util";
import { filesForCli, migrations } from "./migration-files.mjs";

const configPath = ".local/hosted-db.env";
const allowedHost =
  /^(db\.[a-z0-9]{20}\.supabase\.co|[a-z0-9-]+\.pooler\.supabase\.com)$/;

function fail(message) {
  process.stderr.write(`${message}\n`);
  process.exit(1);
}

function connection() {
  if (!existsSync(configPath))
    fail(`Create ${configPath} from scripts/hosted-db.env.example first.`);
  const config = parseEnv(readFileSync(configPath, "utf8"));
  const url = config.SIGNAL_HOSTED_DATABASE_URL;
  const password = config.SIGNAL_HOSTED_DATABASE_PASSWORD;
  let endpoint;
  try {
    endpoint = new URL(url);
  } catch {
    fail("SIGNAL_HOSTED_DATABASE_URL is not a valid postgresql:// URL.");
  }
  if (!["postgres:", "postgresql:"].includes(endpoint.protocol))
    fail("SIGNAL_HOSTED_DATABASE_URL must start with postgresql://.");
  if (!allowedHost.test(endpoint.hostname))
    fail("The database host must be a Supabase project or pooler host.");
  // Keeping the password out of the URL avoids encoding mistakes and keeps
  // it out of process listings.
  if (endpoint.password)
    fail(
      "Remove the password from the URL. Use SIGNAL_HOSTED_DATABASE_PASSWORD.",
    );
  if (!password) fail("Set SIGNAL_HOSTED_DATABASE_PASSWORD.");
  return {
    url,
    host: endpoint.hostname,
    env: {
      ...process.env,
      PGPASSWORD: password,
      PGSSLMODE: "require",
      PGCONNECT_TIMEOUT: "15",
      PGAPPNAME: "signal-migrate-hosted",
    },
  };
}

function psql(target, args) {
  const result = spawnSync(
    "psql",
    [target.url, "-X", "-q", "-v", "ON_ERROR_STOP=1", ...args],
    { env: target.env, encoding: "utf8" },
  );
  if (result.error) fail("psql is required. Install the PostgreSQL client.");
  if (result.status !== 0) fail(result.stderr.trim() || "psql failed.");
  return result.stdout;
}

const { values } = parseArgs({
  options: { list: { type: "boolean" }, yes: { type: "boolean" } },
});
const target = connection();
const files = filesForCli().map(({ filename, cliFilename }) => {
  const [version, ...name] = cliFilename.replace(/\.sql$/, "").split("_");
  return { filename, version, name: name.join("_") };
});

psql(target, [
  "-c",
  "create schema if not exists supabase_migrations; " +
    "create table if not exists supabase_migrations.schema_migrations " +
    "(version text primary key, statements text[], name text);",
]);
const applied = new Set(
  psql(target, [
    "-At",
    "-c",
    "select version from supabase_migrations.schema_migrations",
  ])
    .split("\n")
    .filter(Boolean),
);
const pending = files.filter(({ version }) => !applied.has(version));

process.stdout.write(`Target ${target.host}\n`);
for (const { version, filename } of files)
  process.stdout.write(
    `${applied.has(version) ? "applied" : "pending"}  ${version}  ${filename}\n`,
  );
if (values.list || pending.length === 0) {
  if (pending.length === 0) process.stdout.write("Nothing to apply.\n");
  process.exit(0);
}
if (!values.yes)
  fail(
    `${pending.length} pending. Re-run with --yes to apply them to ${target.host}.`,
  );

const workdir = mkdtempSync(join(tmpdir(), "signal-hosted-"));
try {
  for (const { filename, version, name } of pending) {
    const wrapper = join(workdir, `${version}.sql`);
    writeFileSync(
      wrapper,
      [
        "begin;",
        `\\i '${join(migrations, filename)}'`,
        "insert into supabase_migrations.schema_migrations (version, name) " +
          `values ('${version}', '${name}');`,
        "commit;",
        "",
      ].join("\n"),
    );
    psql(target, ["-f", wrapper]);
    process.stdout.write(`Applied ${filename}\n`);
  }
} finally {
  rmSync(workdir, { recursive: true, force: true });
}
