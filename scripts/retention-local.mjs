import process from "node:process";
import { parseArgs } from "node:util";
import { queryLocalStack } from "./local-stack.mjs";

try {
  const { values, tokens } = parseArgs({
    tokens: true,
    options: { owner: { type: "string" }, execute: { type: "boolean" } },
  });
  const owner = values.owner ?? "";
  if (
    tokens.filter((token) => token.kind === "option" && token.name === "owner")
      .length !== 1 ||
    !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(owner)
  )
    throw new Error("Supply one local operator UUID with --owner.");

  const [counts] = queryLocalStack(
    "select * from signal_maintenance.purge_expired('" +
      owner +
      "', statement_timestamp(), " +
      (values.execute === true) +
      ")",
  );
  process.stdout.write(
    JSON.stringify({
      mode: values.execute ? "execute" : "dry-run",
      ...counts,
    }) + "\n",
  );
} catch (error) {
  const messages = [
    "Supply one local operator UUID with --owner.",
    "A ready native SIGNAL loopback stack is required.",
    "Local database query failed.",
  ];
  process.stderr.write(
    (messages.includes(error.message)
      ? error.message
      : "Usage: npm run db:retention -- --owner UUID [--execute]") + "\n",
  );
  process.exitCode = 1;
}
