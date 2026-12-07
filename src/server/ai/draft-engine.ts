import "server-only";
import type { DraftAdapter } from "../../domain/draft";
import { draftFixture } from "./fixture-draft";
import {
  localModelDraft,
  localModelId,
  localRuntimeStatus,
} from "./local-model";

export type DraftGeneration =
  | { status: "fixture"; adapter: DraftAdapter }
  | { status: "model"; adapter: DraftAdapter }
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
// default. Model mode runs only the one approved local model (D-32), whose ID
// must match exactly; every other value fails closed before any read,
// reservation or network activity. The database applies the same allowlist.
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
  return model === localModelId
    ? { status: "model", adapter: localModelDraft }
    : disabled("model_not_approved");
}

// Read when each server action runs, never from browser input.
export function configuredDraftAdapter() {
  return draftGeneration(process.env).adapter;
}

export type GenerationMode =
  "fixture" | "model" | "model_unavailable" | "disabled";

// What Settings, Discovery and Review show. Only model mode asks the
// loopback runtime whether it is ready; fixture and disabled modes make no
// network call.
export async function generationMode(
  env: Environment = process.env,
  runtimeStatus: () => Promise<"ready" | "unavailable"> = localRuntimeStatus,
): Promise<GenerationMode> {
  const { status } = draftGeneration(env);
  if (status !== "model") return status;
  return (await runtimeStatus()) === "ready" ? "model" : "model_unavailable";
}
