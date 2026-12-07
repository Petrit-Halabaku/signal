"use client";

import { useActionState } from "react";
import type { DraftRequest } from "../../../domain/draft";
import type { GenerationMode } from "../../../server/ai/draft-engine";
import { Feedback } from "../../_components/feedback";
import { submitDraft } from "../actions";

const labels: Record<GenerationMode, string> = {
  fixture: "Generate fixture draft",
  model: "Generate local model draft",
  model_unavailable: "Generate local model draft",
  disabled: "Generate draft",
};

// Shown next to a generation action that cannot run, so a disabled button
// always explains itself.
const unavailable: Partial<Record<GenerationMode, string>> = {
  model_unavailable:
    "The local model runtime is not running. Start it, then reload this page.",
  disabled:
    "Draft generation is disabled. A model needs owner approval before it can run.",
};

export function DraftForm({
  runId,
  conversationId,
  assessmentId,
  sourceVersion,
  operationKey,
  mode,
}: DraftRequest & { mode: GenerationMode }) {
  const [state, action, pending] = useActionState(submitDraft, {
    issue: null,
    operationKey,
  });
  const reason = unavailable[mode];

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="runId" value={runId} />
      <input type="hidden" name="conversationId" value={conversationId} />
      <input type="hidden" name="assessmentId" value={assessmentId} />
      <input type="hidden" name="sourceVersion" value={sourceVersion} />
      <input type="hidden" name="operationKey" value={state.operationKey} />
      <button
        type="submit"
        className="signal-button"
        disabled={pending || reason !== undefined}
        aria-describedby={reason ? "draft-unavailable" : undefined}
      >
        {pending ? "Generating draft…" : labels[mode]}
      </button>
      {reason && (
        <p id="draft-unavailable" className="text-sm text-muted">
          {reason}
        </p>
      )}
      {mode === "model" && (
        <p className="text-sm text-muted">
          The approved local model drafts from synthetic data on this computer.
          Review every revision before approving it.
        </p>
      )}
      {state.issue && <Feedback issue={state.issue} />}
    </form>
  );
}
