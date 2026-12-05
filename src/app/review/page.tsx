import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { parseReviewOptions } from "../../features/review/read-options";
import { requireOperator } from "../../server/auth/session";
import { getReview, listDrafts } from "../../server/persistence/draft";
import { Unavailable } from "../_components/feedback";
import { Time } from "../_components/run-display";
import { Workspace } from "../_components/workspace";

export const metadata: Metadata = {
  title: "Review | SIGNAL",
  robots: { index: false, follow: false },
};

function DraftDetail({
  draft,
  assessment,
  source,
}: NonNullable<Awaited<ReturnType<typeof getReview>>>) {
  return (
    <section
      aria-labelledby="draft-heading"
      className="space-y-5 rounded-lg border border-border bg-surface p-5"
    >
      <header className="space-y-1">
        <h2 id="draft-heading" className="text-lg font-semibold">
          Pending draft
        </h2>
        <p className="text-sm text-muted">
          Fixture draft · Revision {draft.revision} ·{" "}
          <Time value={draft.updatedAt} />
        </p>
      </header>
      <p className="wrap-anywhere whitespace-pre-wrap">{draft.text}</p>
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
          {source.text}
        </blockquote>
        <h4 className="text-sm font-medium">Eligibility evidence</h4>
        {assessment.evidence.map(({ start, end }) => (
          <blockquote
            key={start}
            className="wrap-anywhere border-l-2 border-muted pl-3 text-sm"
          >
            {source.text.slice(start, end)}
          </blockquote>
        ))}
      </section>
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
  try {
    [drafts, detail] = await Promise.all([
      listDrafts(client, actor.id, options),
      options.draft ? getReview(client, actor.id, options.draft) : null,
    ]);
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
  return (
    <Workspace current="/review">
      {heading}
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
        {detail && (
          <div className="xl:col-start-2 xl:row-start-1">
            <DraftDetail {...detail} />
          </div>
        )}
        <section aria-labelledby="inbox-heading" className="space-y-4">
          <h2 id="inbox-heading" className="text-lg font-semibold">
            Pending drafts
          </h2>
          {drafts.items.length === 0 ? (
            <p className="text-muted">
              {options.cursor
                ? "There are no older pending drafts."
                : "Generate a fixture draft from an eligible conversation to see it here."}{" "}
              <Link
                className="signal-link"
                href={options.cursor ? "/review" : "/discovery"}
              >
                {options.cursor ? "Back to Review" : "Open Discovery"}
              </Link>
            </p>
          ) : (
            <ul className="grid gap-3" aria-label="Pending drafts">
              {drafts.items.map((draft) => (
                <li
                  key={draft.id}
                  className="space-y-1 rounded-lg border border-border bg-surface p-4"
                >
                  <Link
                    className="signal-link line-clamp-2 wrap-anywhere"
                    prefetch={false}
                    href={`/review?${new URLSearchParams({ draft: draft.id, ...(options.cursor && { cursor: options.cursor }), ...limit })}`}
                    aria-current={
                      options.draft === draft.id ? "true" : undefined
                    }
                  >
                    {draft.text}
                  </Link>
                  <p className="text-sm text-muted">
                    Fixture draft · <Time value={draft.updatedAt} />
                  </p>
                </li>
              ))}
            </ul>
          )}
          {drafts.nextCursor && (
            <Link
              className="signal-link"
              href={`/review?${new URLSearchParams({ cursor: drafts.nextCursor, ...limit })}`}
            >
              Older drafts
            </Link>
          )}
        </section>
      </div>
    </Workspace>
  );
}
