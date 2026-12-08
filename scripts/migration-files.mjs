import { readdirSync } from "node:fs";
import { join } from "node:path";
import { root } from "./local-stack.mjs";

export const migrations = join(root, "supabase", "migrations");

// Maps YYYYMMDD_NNN_description.sql to the unique numeric versions the
// Supabase CLI and its schema_migrations table expect. Shared by the local
// and hosted migration commands so both record the same versions.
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

export function filesForCli() {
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
