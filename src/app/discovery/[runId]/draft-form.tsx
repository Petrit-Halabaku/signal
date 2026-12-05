"use client";

import { useActionState } from "react";
import type { DraftRequest } from "../../../domain/draft";
import { Feedback } from "../../_components/feedback";
import { submitDraft } from "../actions";

export function DraftForm({
  runId,
  conversationId,
  assessmentId,
  sourceVersion,
  operationKey,
}: DraftRequest) {
  const [state, action, pending] = useActionState(submitDraft, {
    issue: null,
    operationKey,
  });

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="runId" value={runId} />
      <input type="hidden" name="conversationId" value={conversationId} />
      <input type="hidden" name="assessmentId" value={assessmentId} />
      <input type="hidden" name="sourceVersion" value={sourceVersion} />
      <input type="hidden" name="operationKey" value={state.operationKey} />
      <button type="submit" className="signal-button" disabled={pending}>
        {pending ? "Generating draft…" : "Generate fixture draft"}
      </button>
      {state.issue && <Feedback issue={state.issue} />}
    </form>
  );
}
