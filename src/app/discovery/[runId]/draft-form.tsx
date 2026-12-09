"use client";

import { useActionState } from "react";
import type { DraftRequest } from "../../../domain/draft";
import type { GenerationMode } from "../../../server/ai/draft-engine";
import { Feedback } from "../../_components/feedback";
import { Button } from "../../_components/ui/button";
import { Notice } from "../../_components/ui/notice";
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
  synthetic = true,
}: DraftRequest & { mode: GenerationMode; synthetic?: boolean }) {
  const [state, action, pending] = useActionState(submitDraft, {
    issue: null,
    operationKey,
  });
  // Fixture replies exist only for the synthetic questions, so a live post
  // needs the approved local model (D-39).
  const reason =
    unavailable[mode] ??
    (!synthetic && mode === "fixture"
      ? "Live posts are drafted by the approved local model. Start it in model mode, then reload this page."
      : undefined);

  return (
    <form action={action} className="grid gap-3">
      <input type="hidden" name="runId" value={runId} />
      <input type="hidden" name="conversationId" value={conversationId} />
      <input type="hidden" name="assessmentId" value={assessmentId} />
      <input type="hidden" name="sourceVersion" value={sourceVersion} />
      <input type="hidden" name="operationKey" value={state.operationKey} />
      <Button
        className="w-fit"
        disabled={pending || reason !== undefined}
        pending={pending}
        aria-describedby={reason ? "draft-unavailable" : undefined}
      >
        {pending ? "Generating draft…" : labels[mode]}
      </Button>
      {reason && (
        <Notice id="draft-unavailable" tone="caution" icon="alert">
          {reason}
        </Notice>
      )}
      {mode === "model" && (
        <Notice tone="neutral">
          The approved local model drafts from{" "}
          {synthetic ? "synthetic data" : "this public post"} on this computer.
          Review every revision before approving it.
        </Notice>
      )}
      {state.issue && <Feedback issue={state.issue} />}
    </form>
  );
}
