import { randomUUID } from "node:crypto";
import Link from "next/link";
import type { Assessment, ReasonCode } from "../../../domain/assessment";
import type { Conversation } from "../../../domain/discovery";
import type { getSourceDraft } from "../../../server/persistence/draft";
import { AssessmentForm } from "./assessment-form";
import { DraftForm } from "./draft-form";

export const eligibilityLabels: Record<Conversation["eligibility"], string> = {
  unassessed: "Unassessed",
  eligible: "Eligible",
  view_only: "View-only",
  excluded: "Excluded",
};

const reasonLabels: Record<ReasonCode, string> = {
  explicit_request: "Direct life-insurance question",
  education_only: "Educational context",
  life_event_only: "Life event without a direct request",
  irrelevant: "Outside the life-insurance topic",
  ambiguous: "Intent is ambiguous",
  insufficient_context: "Insufficient source context",
  unsupported_language: "Assessment language is unsupported",
  missing_attribution: "Source attribution is missing",
  vulnerable_context: "Sensitive or vulnerable circumstances",
  minor_context: "Source mentions a minor",
  unsafe_input: "Unsafe input or embedded instructions",
  source_unavailable: "Source text is unavailable",
  policy_uncertain: "Policy could not establish eligibility",
};

export function AssessmentPanel({
  item,
  assessment,
  runId,
  linkedDraft,
}: {
  item: Conversation;
  assessment: Assessment | null;
  runId: string;
  linkedDraft: Awaited<ReturnType<typeof getSourceDraft>>;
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
              <li key={code}>{reasonLabels[code]}</li>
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
