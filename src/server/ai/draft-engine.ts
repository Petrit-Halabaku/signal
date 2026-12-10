import "server-only";
import type { DraftKind } from "../../domain/assessment";
import type { DraftAdapter } from "../../domain/draft";
import { draftFixture } from "./fixture-draft";
import {
  configuredTransport,
  localModelDraftFor,
  localModelId,
  localRuntimeStatus,
  modelEndpoint,
  requestLocalEvent,
  requestLocalIntent,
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
// must match exactly, at the configured endpoint (D-49); every other value,
// including a malformed endpoint or key, fails closed before any read,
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
  if (model !== localModelId) return disabled("model_not_approved");
  return modelEndpoint(env)
    ? {
        status: "model",
        adapter: localModelDraftFor(configuredTransport(env)),
      }
    : disabled("invalid_configuration");
}

// Read when each server action runs, never from browser input.
export function configuredDraftAdapter() {
  return draftGeneration(process.env).adapter;
}

export type GenerationMode =
  "fixture" | "model" | "model_unavailable" | "disabled";

// What Settings, Discovery and Review show. Only model mode asks the
// configured runtime whether it is ready; fixture and disabled modes make no
// network call.
export async function generationMode(
  env: Environment = process.env,
  runtimeStatus: () => Promise<"ready" | "unavailable"> = () =>
    localRuntimeStatus(configuredTransport(env)),
): Promise<GenerationMode> {
  const { status } = draftGeneration(env);
  if (status !== "model") return status;
  return (await runtimeStatus()) === "ready" ? "model" : "model_unavailable";
}

// `evidence` is the cited question or life-event sentence (D-47).
export type LiveReview = (input: {
  text: string;
  kind: DraftKind;
  evidence: string;
}) => Promise<"request" | "not_request" | "unavailable">;

const intentTimeoutMs = 20_000;

// D-46: in model mode a live post that the rules found eligible gets one
// yes/no check from the local model: `intent-v1` for a question, `event-v1`
// for a life event (D-47). A stopped runtime, timeout or invalid answer
// reads as unavailable, and the rules decision stands.
export function configuredLiveReview(
  env: Environment = process.env,
  ask: typeof requestLocalIntent = (text, question, signal) =>
    requestLocalIntent(text, question, signal, configuredTransport(env)),
  askEvent: typeof requestLocalEvent = (text, event, signal) =>
    requestLocalEvent(text, event, signal, configuredTransport(env)),
): LiveReview | undefined {
  if (draftGeneration(env).status !== "model") return undefined;
  return async ({ text, kind, evidence }) => {
    try {
      const signal = AbortSignal.timeout(intentTimeoutMs);
      return kind === "life_event"
        ? await askEvent(text, evidence, signal)
        : await ask(text, evidence, signal);
    } catch {
      return "unavailable";
    }
  };
}
