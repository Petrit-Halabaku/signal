"use client";

import { useActionState } from "react";
import type { AssessmentRequest } from "../../../domain/assessment";
import { Feedback } from "../../_components/feedback";
import { Button } from "../../_components/ui/button";
import { submitAssessment } from "../actions";

export function AssessmentForm({
  runId,
  conversationId,
  sourceVersion,
  operationKey,
}: AssessmentRequest) {
  const [issue, action, pending] = useActionState(submitAssessment, null);
  return (
    <form action={action} className="grid gap-3">
      <input type="hidden" name="runId" value={runId} />
      <input type="hidden" name="conversationId" value={conversationId} />
      <input type="hidden" name="sourceVersion" value={sourceVersion} />
      <input type="hidden" name="operationKey" value={operationKey} />
      <Button className="w-fit" disabled={pending} pending={pending}>
        {pending ? "Assessing…" : "Assess conversation"}
      </Button>
      {issue && <Feedback issue={issue} />}
    </form>
  );
}
