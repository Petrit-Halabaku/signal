import { randomUUID } from "node:crypto";
import Link from "next/link";
import type { Assessment } from "../../../domain/assessment";
import type { Conversation } from "../../../domain/discovery";
import type { GenerationMode } from "../../../server/ai/draft-engine";
import type { getSourceDraft } from "../../../server/persistence/draft";
import { assessmentReasonLabels } from "../../_components/assessment-reason-labels";
import { Badge } from "../../_components/ui/badge";
import { ArrowRightIcon } from "../../_components/ui/icons";
import type { Tone } from "../../_components/ui/tone";
import { AssessmentForm } from "./assessment-form";
import { DraftForm } from "./draft-form";

export const eligibilityLabels: Record<Conversation["eligibility"], string> = {
  unassessed: "Not assessed yet",
  eligible: "Eligible",
  view_only: "View-only",
  excluded: "Excluded",
};

export const eligibilityTones: Record<Conversation["eligibility"], Tone> = {
  unassessed: "neutral",
  eligible: "positive",
  view_only: "caution",
  excluded: "critical",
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
      className="grid gap-4 border-t border-border pt-5"
    >
      <h3 id="assessment-heading" className="text-sm font-semibold">
        Eligibility assessment
      </h3>
      {assessment ? (
        <>
          <Badge
            as="p"
            aria-live="polite"
            tone={eligibilityTones[assessment.eligibility]}
            className="text-sm"
          >
            {eligibilityLabels[assessment.eligibility]}
          </Badge>
          <ul aria-label="Decision reasons" className="grid gap-1.5 text-sm">
            {assessment.reasonCodes.map((code) => (
              <li key={code} className="flex items-start gap-2">
                <span
                  aria-hidden="true"
                  className="mt-2 size-1 shrink-0 rounded-full bg-muted"
                />
                {assessmentReasonLabels[code]}
              </li>
            ))}
          </ul>
          {item.text && assessment.evidence.length > 0 && (
            <div className="grid gap-2">
              <h4 className="signal-eyebrow">Source evidence</h4>
              {assessment.evidence.map(({ start, end }) => (
                <blockquote
                  key={start}
                  className="rounded-r-signal-sm border-l-2 border-brand-text bg-surface-sunken py-2 pr-3 pl-3 text-sm wrap-anywhere"
                >
                  {item.text?.slice(start, end)}
                </blockquote>
              ))}
            </div>
          )}
          <p className="text-xs text-muted">
            {assessment.engine === "rules"
              ? "Policy rules"
              : assessment.engine === "rules_model"
                ? "Policy rules + local model check"
                : "Synthetic fixture assessment"}{" "}
            · {assessment.policyVersion} · Source v{assessment.sourceVersion}
          </p>
          {assessment.eligibility === "eligible" &&
            item.text &&
            (linkedDraft ? (
              <Link
                className="signal-button-secondary w-fit"
                href={`/review?${new URLSearchParams({ draft: linkedDraft.id, state: linkedDraft.state })}`}
              >
                {linkedDraft.state === "pending"
                  ? "Open pending draft"
                  : "Open recorded review"}
                <ArrowRightIcon className="size-4" />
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
                synthetic={item.source.synthetic}
              />
            ))}
        </>
      ) : (
        <>
          <p className="text-sm text-muted">
            {item.text
              ? "Not assessed yet"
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
