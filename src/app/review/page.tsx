import { randomUUID } from "node:crypto";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  parseReviewOptions,
  reviewStates,
} from "../../features/review/read-options";
import { draftPolicyVersion } from "../../domain/draft";
import { requireOperator } from "../../server/auth/session";
import {
  getReview,
  getReviewRun,
  getSourceDraft,
  listDrafts,
} from "../../server/persistence/draft";
import { Unavailable } from "../_components/feedback";
import { Time } from "../_components/run-display";
import { Workspace } from "../_components/workspace";
import { DraftControls } from "./draft-controls";
import { originLabels, reasonLabels, stateLabels } from "./labels";

export const metadata: Metadata = {
  title: "Review | SIGNAL",
  robots: { index: false, follow: false },
};

function DraftDetail({
  draft,
  assessment,
  source,
  decision,
  runId,
  latest,
}: NonNullable<Awaited<ReturnType<typeof getReview>>> & {
  runId: string | null;
  latest: Awaited<ReturnType<typeof getSourceDraft>>;
}) {
  const sourceText = source?.text;
  return (
    <section
      aria-labelledby="draft-heading"
      className="space-y-5 rounded-lg border border-border bg-surface p-5"
    >
      <header className="space-y-1">
        <h2 id="draft-heading" className="text-lg font-semibold">
          {stateLabels[draft.state]} draft
        </h2>
        <p className="text-sm text-muted">
          {originLabels[draft.origin]} · Revision {draft.revision} ·{" "}
          <Time value={draft.updatedAt} />
        </p>
      </header>
      {draft.text ? (
        <p className="wrap-anywhere whitespace-pre-wrap">{draft.text}</p>
      ) : (
        <p className="text-sm text-muted">
          Draft wording is unavailable because the source changed or was
          withheld.
        </p>
      )}
      {draft.state === "pending" &&
        draft.validationVersion !== draftPolicyVersion && (
          <p className="text-sm text-muted">
            This revision was saved under an earlier draft policy. Approval
            checks its wording against the current policy first. If approval is
            refused, edit, regenerate or reject the draft.
          </p>
        )}
      {decision && (
        <p role="status" className="text-sm font-medium">
          {stateLabels[decision.outcome]} on <Time value={decision.decidedAt} />
          {decision.reason && ` · ${reasonLabels[decision.reason]}`}
        </p>
      )}
      {draft.parentId && (
        <Link
          className="signal-link text-sm"
          href={`/review?${new URLSearchParams({ draft: draft.parentId, state: "superseded" })}`}
        >
          Open previous revision
        </Link>
      )}
      {source && sourceText && assessment && (
        <section
          aria-labelledby="review-source-heading"
          className="space-y-3 border-t border-border pt-4"
        >
          <h3 id="review-source-heading" className="font-semibold">
            Conversation source
          </h3>
          <p className="wrap-anywhere text-sm text-muted">
            Synthetic Data · {source.fixtureId} · Source v{draft.sourceVersion}
          </p>
          <blockquote className="wrap-anywhere border-l-2 border-muted pl-4 whitespace-pre-wrap">
            {sourceText}
          </blockquote>
          <h4 className="text-sm font-medium">Eligibility evidence</h4>
          {assessment.evidence.map(({ start, end }) => (
            <blockquote
              key={start}
              className="wrap-anywhere border-l-2 border-muted pl-3 text-sm"
            >
              {sourceText.slice(start, end)}
            </blockquote>
          ))}
        </section>
      )}
      <DraftControls
        key={draft.conversationId}
        draft={draft}
        runId={runId}
        latest={latest}
        operationKeys={{
          edit: randomUUID(),
          regenerate: randomUUID(),
          approve: randomUUID(),
          reject: randomUUID(),
        }}
      />
    </section>
  );
}

export default async function ReviewPage({
  searchParams,
}: PageProps<"/review">) {
  const options = parseReviewOptions(await searchParams);
  const session = await requireOperator(
    options?.draft ? `/review?draft=${options.draft}` : "/review",
  );
  const heading = <h1 className="text-3xl font-bold tracking-tight">Review</h1>;
  if (session.status !== "ready") {
    return (
      <Workspace current="/review">
        {heading}
        <Unavailable />
      </Workspace>
    );
  }
  if (!options) {
    return (
      <Workspace current="/review">
        {heading}
        <p role="alert">This Review page link is invalid.</p>
        <Link className="signal-link" href="/review">
          Open Review
        </Link>
      </Workspace>
    );
  }

  const { client, actor } = session;
  let drafts: Awaited<ReturnType<typeof listDrafts>>;
  let detail: Awaited<ReturnType<typeof getReview>>;
  let runId: string | null = null;
  let latest: Awaited<ReturnType<typeof getSourceDraft>> = null;
  try {
    [drafts, detail] = await Promise.all([
      listDrafts(client, actor.id, options),
      options.draft ? getReview(client, actor.id, options.draft) : null,
    ]);
    if (detail?.draft.state === "pending") {
      runId = await getReviewRun(client, actor.id, detail.draft.conversationId);
    } else if (detail?.draft.state === "superseded" && detail.source) {
      latest = await getSourceDraft(
        client,
        actor.id,
        detail.draft.conversationId,
        detail.draft.sourceVersion,
      );
    }
  } catch {
    return (
      <Workspace current="/review">
        {heading}
        <Unavailable />
      </Workspace>
    );
  }
  if (options.draft && !detail) notFound();

  const limit: Record<string, string> =
    options.limit === 20 ? {} : { limit: String(options.limit) };
  const listLabel = `${stateLabels[options.state]} drafts`;
  return (
    <Workspace current="/review">
      {heading}
      <nav aria-label="Draft states" className="flex flex-wrap gap-x-5 gap-y-2">
        {reviewStates.map((state) => (
          <Link
            key={state}
            className="signal-link"
            href={`/review?${new URLSearchParams({ state })}`}
            aria-current={options.state === state ? "page" : undefined}
          >
            {stateLabels[state]}
          </Link>
        ))}
      </nav>
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
        {detail && (
          <div className="xl:col-start-2 xl:row-start-1">
            <DraftDetail {...detail} runId={runId} latest={latest} />
          </div>
        )}
        <section aria-labelledby="inbox-heading" className="space-y-4">
          <h2 id="inbox-heading" className="text-lg font-semibold">
            {listLabel}
          </h2>
          {drafts.items.length === 0 ? (
            <p className="text-muted">
              {options.cursor
                ? "There are no older drafts in this view."
                : `No ${options.state} drafts.`}
              {options.state === "pending" && !options.cursor && (
                <>
                  {" "}
                  <Link className="signal-link" href="/discovery">
                    Open Discovery
                  </Link>
                </>
              )}
            </p>
          ) : (
            <ul className="grid gap-3" aria-label={listLabel}>
              {drafts.items.map((draft) => (
                <li
                  key={draft.id}
                  className="space-y-1 rounded-lg border border-border bg-surface p-4"
                >
                  <Link
                    className="signal-link line-clamp-2 wrap-anywhere"
                    prefetch={false}
                    href={`/review?${new URLSearchParams({ draft: draft.id, state: options.state, ...(options.cursor && { cursor: options.cursor }), ...limit })}`}
                    aria-current={
                      options.draft === draft.id ? "true" : undefined
                    }
                  >
                    {draft.text ??
                      `Revision ${draft.revision} · Wording unavailable`}
                  </Link>
                  <p className="text-sm text-muted">
                    {originLabels[draft.origin]} ·{" "}
                    <Time value={draft.updatedAt} />
                  </p>
                </li>
              ))}
            </ul>
          )}
          {drafts.nextCursor && (
            <Link
              className="signal-link"
              href={`/review?${new URLSearchParams({ cursor: drafts.nextCursor, state: options.state, ...limit })}`}
            >
              Older drafts
            </Link>
          )}
        </section>
      </div>
    </Workspace>
  );
}
