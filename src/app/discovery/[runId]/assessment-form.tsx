"use client";

import { useActionState } from "react";
import type { AssessmentRequest } from "../../../domain/assessment";
import { Feedback } from "../../_components/feedback";
import { submitAssessment } from "../actions";

export function AssessmentForm({
  runId,
  conversationId,
  sourceVersion,
  operationKey,
}: AssessmentRequest) {
  const [issue, action, pending] = useActionState(submitAssessment, null);
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="runId" value={runId} />
      <input type="hidden" name="conversationId" value={conversationId} />
      <input type="hidden" name="sourceVersion" value={sourceVersion} />
      <input type="hidden" name="operationKey" value={operationKey} />
      <button type="submit" className="signal-button" disabled={pending}>
        {pending ? "Assessing…" : "Assess conversation"}
      </button>
      {issue && <Feedback issue={issue} />}
    </form>
  );
}
