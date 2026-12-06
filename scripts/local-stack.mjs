import { execFileSync } from "node:child_process";
import { existsSync, realpathSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";
import { fileURLToPath, URL } from "node:url";

export const root = fileURLToPath(new URL("../", import.meta.url));
const bootstrapped = join(root, ".local/bin/supabase");
export const cli =
  process.env.SIGNAL_SUPABASE_BIN ||
  (existsSync(bootstrapped) ? bootstrapped : "supabase");
export const cliEnv = {
  ...process.env,
  SUPABASE_TELEMETRY_DISABLED: "1",
  SUPABASE_NO_UPDATE_NOTIFIER: "1",
};
export const apiUrl = "http://127.0.0.1:55321";
const stack = "signal-loopback";
delete cliEnv.SUPABASE_ACCESS_TOKEN;

/** @param {string[]} args */
function cliJson(args) {
  const result = execFileSync(cli, [...args, "--output-format", "json"], {
    cwd: root,
    env: cliEnv,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
    timeout: 25_000,
  });
  return JSON.parse(result);
}

export function loopbackStatus() {
  try {
    if (process.env.SUPABASE_URL && process.env.SUPABASE_URL !== apiUrl)
      throw new Error();
    const status = cliJson(["status", "--stack", stack]);
    const database = status.endpoints?.["database.sql"];
    if (
      status.runtime !== "native" ||
      status.readiness !== "ready" ||
      status.identity?.name !== stack ||
      !/^[0-9a-f]{64}$/.test(status.identity?.id ?? "") ||
      realpathSync(status.identity.project_root) !== realpathSync(root) ||
      status.env?.API_URL !== apiUrl ||
      database?.address !== "127.0.0.1" ||
      database?.port !== 55322
    )
      throw new Error();
    return status;
  } catch {
    throw new Error("A ready native SIGNAL loopback stack is required.");
  }
}

/** @param {string} sql */
export function executeLocalSql(sql) {
  const status = loopbackStatus();
  try {
    const database = new URL(status.env.DB_URL);
    if (
      database.protocol !== "postgresql:" ||
      database.hostname !== "127.0.0.1" ||
      database.port !== "55322" ||
      database.pathname !== "/postgres" ||
      database.username !== "postgres" ||
      !database.password ||
      database.search ||
      database.hash
    )
      throw new Error();
    return execFileSync(
      "psql",
      [
        "-X",
        "--quiet",
        "--no-align",
        "--tuples-only",
        "--no-password",
        "--set",
        "ON_ERROR_STOP=1",
        "--command",
        sql,
      ],
      {
        cwd: root,
        env: {
          PATH: process.env.PATH,
          PGHOSTADDR: "127.0.0.1",
          PGPORT: "55322",
          PGDATABASE: "postgres",
          PGUSER: "postgres",
          PGPASSWORD: decodeURIComponent(database.password),
          PGSSLMODE: "disable",
          PGCONNECT_TIMEOUT: "3",
          PGOPTIONS: "-c statement_timeout=8000 -c lock_timeout=2000",
        },
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
        timeout: 15_000,
      },
    );
  } catch {
    throw new Error("Local database query failed.");
  }
}

/** @param {string} sql @returns {Record<string, unknown>[]} */
export function queryLocalStack(sql) {
  return JSON.parse(
    executeLocalSql(
      "select coalesce(json_agg(result), '[]') from (" + sql + ") result",
    ),
  );
}
