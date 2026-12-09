"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useState, type ReactNode } from "react";
import type { Draft } from "../../domain/draft";
import type { GenerationMode } from "../../server/ai/draft-engine";
import { Feedback } from "../_components/feedback";
import { Button } from "../_components/ui/button";
import { ShieldIcon } from "../_components/ui/icons";
import { submitReview } from "./actions";
import { reasonLabels } from "./labels";

type Intent = "edit" | "regenerate" | "approve" | "reject";
const buttons: Record<Intent, { ready: string; working: string }> = {
  edit: { ready: "Save edit", working: "Saving…" },
  regenerate: { ready: "Regenerate draft", working: "Regenerating…" },
  approve: { ready: "Approve saved revision", working: "Recording approval…" },
  reject: { ready: "Reject saved revision", working: "Recording rejection…" },
};

function ReviewForm({
  draft,
  intent,
  operationKey,
  disabled,
  label,
  describedBy,
  variant = "secondary",
  children,
}: {
  draft: Pick<Draft, "id" | "revision">;
  intent: Intent;
  operationKey: string;
  disabled?: boolean;
  label?: string;
  describedBy?: string;
  variant?: "primary" | "secondary";
  children?: ReactNode;
}) {
  const router = useRouter();
  const [state, submit, pending] = useActionState(submitReview, {
    issue: null,
    operationKey,
  });
  return (
    <form action={submit} className="grid gap-3">
      <input type="hidden" name="draftId" value={draft.id} />
      <input type="hidden" name="expectedRevision" value={draft.revision} />
      <input type="hidden" name="action" value={intent} />
      <input type="hidden" name="operationKey" value={state.operationKey} />
      {children}
      <Button
        variant={variant}
        className="w-fit"
        disabled={disabled || pending}
        pending={pending}
        aria-describedby={describedBy}
      >
        {pending ? buttons[intent].working : (label ?? buttons[intent].ready)}
      </Button>
      {state.issue && (
        <>
          <Feedback issue={state.issue} />
          {(state.issue.code === "CONFLICT" ||
            state.issue.code === "STALE_SOURCE") && (
            <button
              type="button"
              className="signal-link w-fit"
              onClick={() => router.refresh()}
            >
              Refresh review
            </button>
          )}
        </>
      )}
    </form>
  );
}

const regenerateLabels: Record<GenerationMode, string> = {
  fixture: "Regenerate fixture draft",
  model: "Regenerate local model draft",
  model_unavailable: "Regenerate local model draft",
  disabled: "Regenerate draft",
};

const regenerateUnavailable: Partial<Record<GenerationMode, string>> = {
  model_unavailable:
    "The local model runtime is not running. Start it, then reload this page.",
  disabled:
    "Draft generation is disabled. A model needs owner approval before it can run.",
};

export function DraftControls({
  draft,
  runId,
  latest,
  generation,
  operationKeys,
}: {
  draft: Draft;
  runId: string | null;
  latest: Pick<Draft, "id" | "state"> | null;
  generation: GenerationMode;
  operationKeys: Record<Intent, string>;
}) {
  const [edit, setEdit] = useState<{ draftId: string; text: string } | null>(
    null,
  );
  const saved = draft.text ?? "";
  const text = edit?.draftId === draft.id ? edit.text : saved;
  const dirty = text !== saved;

  if (draft.state !== "pending") {
    if (!dirty && !latest) return null;
    return (
      <div className="grid gap-3 border-t border-border pt-5">
        {dirty && (
          <label className="signal-field">
            Unsaved draft wording
            <textarea
              className="signal-input w-full font-normal"
              value={text}
              readOnly
              rows={4}
            />
          </label>
        )}
        {latest && (
          <Link
            className="signal-link w-fit"
            href={`/review?${new URLSearchParams({ draft: latest.id, state: latest.state })}`}
            onClick={() => {
              if (dirty) setEdit({ draftId: latest.id, text });
            }}
          >
            Open current revision
          </Link>
        )}
      </div>
    );
  }

  return (
    <div className="grid gap-6 border-t border-border pt-5" key={draft.id}>
      <div className="flex gap-3 rounded-signal-sm border border-border bg-surface-sunken px-3.5 py-3 text-sm">
        <ShieldIcon className="mt-px size-4 shrink-0 text-caution" />
        <p id="draft-policy-note" className="text-muted">
          Automated checks reject known risky wording, such as assurances,
          individual advice, prices, urgency, contact invitations and personal
          details. They cannot confirm that wording is accurate, appropriate or
          suitable for this conversation. Read every revision against the source
          before you approve it. SIGNAL has no send action: approval records a
          decision about this wording only.
        </p>
      </div>
      <ReviewForm
        draft={draft}
        intent="edit"
        operationKey={operationKeys.edit}
        disabled={!dirty}
      >
        <div className="grid gap-1.5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <label
              htmlFor="draft-wording"
              className="text-[0.8125rem] font-medium tracking-[-0.005em]"
            >
              Edit draft wording
            </label>
            {/* The limit is enforced by maxLength; the count is a visual aid. */}
            <span aria-hidden="true" className="font-mono text-xs text-muted">
              {text.length} / 1200
            </span>
          </div>
          <textarea
            id="draft-wording"
            name="text"
            className="signal-input w-full text-base leading-relaxed"
            rows={5}
            maxLength={1200}
            value={text}
            required
            aria-describedby="draft-policy-note"
            onChange={(event) =>
              setEdit({ draftId: draft.id, text: event.target.value })
            }
          />
        </div>
        {dirty && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <p className="text-sm text-caution">
              Save or discard your edit before regenerating or approving.
            </p>
            <button
              type="button"
              className="signal-link text-sm"
              onClick={() => setEdit(null)}
            >
              Discard edit
            </button>
          </div>
        )}
      </ReviewForm>

      {runId && (
        <ReviewForm
          draft={draft}
          intent="regenerate"
          operationKey={operationKeys.regenerate}
          disabled={dirty || generation in regenerateUnavailable}
          label={regenerateLabels[generation]}
          describedBy={
            generation in regenerateUnavailable
              ? "regenerate-unavailable"
              : undefined
          }
        >
          <input type="hidden" name="runId" value={runId} />
          {regenerateUnavailable[generation] && (
            <p id="regenerate-unavailable" className="text-sm text-muted">
              {regenerateUnavailable[generation]}
            </p>
          )}
        </ReviewForm>
      )}

      <div className="grid gap-4 border-t border-border pt-5 sm:grid-cols-2 sm:gap-6">
        <ReviewForm
          draft={draft}
          intent="approve"
          operationKey={operationKeys.approve}
          disabled={dirty}
          variant="primary"
        >
          <span className="signal-eyebrow">Approve</span>
          <label className="flex items-start gap-3 text-sm">
            <input
              className="mt-0.5 size-4 shrink-0 rounded-signal-xs accent-action"
              type="checkbox"
              name="reviewAttested"
              value="true"
              required
              disabled={dirty}
              aria-describedby="draft-policy-note"
            />
            <span>
              I reviewed this saved revision against the source, confirmed it is
              a respectful opener, general information or a clarifying question,
              and will post it only from an account that identifies the
              business.
            </span>
          </label>
        </ReviewForm>

        <ReviewForm
          draft={draft}
          intent="reject"
          operationKey={operationKeys.reject}
        >
          <span className="signal-eyebrow">Reject</span>
          <label className="signal-field">
            Rejection reason
            <select
              name="reason"
              className="signal-input font-normal"
              defaultValue=""
              required
            >
              <option value="" disabled>
                Select a reason
              </option>
              {Object.entries(reasonLabels).map(([reason, label]) => (
                <option key={reason} value={reason}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </ReviewForm>
      </div>
    </div>
  );
}
