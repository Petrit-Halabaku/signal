import type { AssessmentDecision, Eligibility } from "../../domain/assessment";
import { assessmentReasonLabels } from "../_components/assessment-reason-labels";

export type Outcome = {
  eligibility: Eligibility;
  reasons: string[];
  evidence: string | null;
};

// A plain, serialisable view of a policy decision. A decision the policy
// cannot reach is shown as view-only, which is how the workspace treats it.
export function describeDecision(
  text: string,
  decision: AssessmentDecision | null,
): Outcome {
  if (!decision)
    return {
      eligibility: "view_only",
      reasons: [assessmentReasonLabels.policy_uncertain],
      evidence: null,
    };
  const range = decision.evidence[0];
  return {
    eligibility: decision.eligibility,
    reasons: decision.reasonCodes.map((code) => assessmentReasonLabels[code]),
    evidence: range ? text.slice(range.start, range.end) : null,
  };
}

export const outcomeLabels: Record<Eligibility, string> = {
  eligible: "Eligible",
  view_only: "View-only",
  excluded: "Excluded",
};

export const outcomeTones = {
  eligible: "positive",
  view_only: "caution",
  excluded: "critical",
} as const satisfies Record<Eligibility, string>;
