import "server-only";
import type { DraftAdapter } from "../../domain/draft";
import { draftFixture } from "./fixture-draft";

export type DraftGeneration =
  | { status: "fixture"; adapter: DraftAdapter }
  | {
      status: "disabled";
      reason:
        | "invalid_configuration"
        | "missing_configuration"
        | "model_not_approved";
      adapter: null;
    };

type Environment = Readonly<Record<string, string | undefined>>;

// The only configuration boundary for draft generation. Fixture mode is the
// default and the only executable engine. A model engine is recognized so
// that it fails closed: this build has no model adapter, no model is
// approved, and the database refuses any non-fixture identity.
export function draftGeneration(env: Environment): DraftGeneration {
  const engine = env.SIGNAL_DRAFT_ENGINE ?? "";
  const model = env.SIGNAL_DRAFT_MODEL ?? "";
  const disabled = (
    reason: Extract<DraftGeneration, { adapter: null }>["reason"],
  ) => ({ status: "disabled", reason, adapter: null }) as const;

  if (engine === "" || engine === "fixture")
    return model === ""
      ? { status: "fixture", adapter: draftFixture }
      : disabled("invalid_configuration");
  if (engine !== "model") return disabled("invalid_configuration");
  if (model === "") return disabled("missing_configuration");
  return disabled("model_not_approved");
}

// Read when each server action runs, never from browser input.
export function configuredDraftAdapter() {
  return draftGeneration(process.env).adapter;
}
