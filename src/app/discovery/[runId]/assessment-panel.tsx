import { randomUUID } from "node:crypto";
import Link from "next/link";
import type { Assessment } from "../../../domain/assessment";
import type { Conversation } from "../../../domain/discovery";
import type { GenerationMode } from "../../../server/ai/draft-engine";
import type { getSourceDraft } from "../../../server/persistence/draft";
import { assessmentReasonLabels } from "../../_components/assessment-reason-labels";
import { AssessmentForm } from "./assessment-form";
import { DraftForm } from "./draft-form";

export const eligibilityLabels: Record<Conversation["eligibility"], string> = {
  unassessed: "Unassessed",
  eligible: "Eligible",
  view_only: "View-only",
  excluded: "Excluded",
};

export function AssessmentPanel({
  item,
  assessment,
  runId,
  linkedDraft,
  generation,
}: {
  item: Conversation;
  assessment: Assessment | null;
  runId: string;
  linkedDraft: Awaited<ReturnType<typeof getSourceDraft>>;
  generation: GenerationMode;
}) {
  return (
    <section
      aria-labelledby="assessment-heading"
      className="space-y-3 border-t border-border pt-4"
    >
      <h3 id="assessment-heading" className="font-semibold">
        Eligibility assessment
      </h3>
      {assessment ? (
        <>
          <p aria-live="polite" className="font-semibold">
            {eligibilityLabels[assessment.eligibility]}
          </p>
          <ul
            aria-label="Decision reasons"
            className="list-inside list-disc space-y-1 text-sm"
          >
            {assessment.reasonCodes.map((code) => (
              <li key={code}>{assessmentReasonLabels[code]}</li>
            ))}
          </ul>
          {item.text && assessment.evidence.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-sm font-medium">Source evidence</h4>
              {assessment.evidence.map(({ start, end }) => (
                <blockquote
                  key={start}
                  className="wrap-anywhere border-l-2 border-muted pl-3 text-sm"
                >
                  {item.text?.slice(start, end)}
                </blockquote>
              ))}
            </div>
          )}
          <p className="text-xs text-muted">
            {assessment.engine === "rules"
              ? "Policy rules"
              : "Synthetic fixture assessment"}{" "}
            · {assessment.policyVersion} · Source v{assessment.sourceVersion}
          </p>
          {assessment.eligibility === "eligible" &&
            item.text &&
            (linkedDraft ? (
              <Link
                className="signal-link"
                href={`/review?${new URLSearchParams({ draft: linkedDraft.id, state: linkedDraft.state })}`}
              >
                {linkedDraft.state === "pending"
                  ? "Open pending draft"
                  : "Open recorded review"}
              </Link>
            ) : (
              <DraftForm
                key={assessment.id}
                runId={runId}
                conversationId={item.id}
                assessmentId={assessment.id}
                sourceVersion={assessment.sourceVersion}
                operationKey={randomUUID()}
                mode={generation}
              />
            ))}
        </>
      ) : (
        <>
          <p className="text-sm text-muted">
            {item.text
              ? "Unassessed"
              : "Source text is unavailable for assessment."}
          </p>
          {item.text && (
            <AssessmentForm
              key={`${item.id}:${item.version}`}
              runId={runId}
              conversationId={item.id}
              sourceVersion={item.version}
              operationKey={randomUUID()}
            />
          )}
        </>
      )}
    </section>
  );
}
