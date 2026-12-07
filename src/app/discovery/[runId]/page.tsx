import { randomUUID } from "node:crypto";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { issueMessages, type Conversation } from "../../../domain/discovery";
import type { Assessment } from "../../../domain/assessment";
import { uuid } from "../../../domain/discovery-input";
import {
  pageResults,
  parseResultOptions,
} from "../../../features/discovery/read-options";
import {
  generationMode,
  type GenerationMode,
} from "../../../server/ai/draft-engine";
import { requireOperator } from "../../../server/auth/session";
import { getRun, listMemberships } from "../../../server/persistence/discovery";
import { getSourceDraft } from "../../../server/persistence/draft";
import { Unavailable } from "../../_components/feedback";
import { runLabels, Time } from "../../_components/run-display";
import { Workspace } from "../../_components/workspace";
import { SearchForm } from "../search-form";
import { SourceHeading } from "./source-heading";
import { AssessmentPanel, eligibilityLabels } from "./assessment-panel";
import { RefreshWhileRunning } from "./progress";

export const metadata: Metadata = {
  title: "Search results | SIGNAL",
  robots: { index: false, follow: false },
};

function SourceDetail({
  item,
  closeHref,
  assessment,
  runId,
  linkedDraft,
  generation,
}: {
  item: Conversation;
  closeHref: string;
  assessment: Assessment | null;
  runId: string;
  linkedDraft: Awaited<ReturnType<typeof getSourceDraft>>;
  generation: GenerationMode;
}) {
  return (
    <section
      id="source-detail"
      aria-labelledby="source-heading"
      className="space-y-4 rounded-lg border border-border bg-surface p-5"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <SourceHeading conversationId={item.id} />
        <Link href={closeHref} className="signal-link text-sm">
          Close source
        </Link>
      </div>
      <dl className="grid gap-x-4 gap-y-2 text-sm sm:grid-cols-[auto_1fr]">
        <dt className="font-medium">Source</dt>
        <dd>{item.source.label}</dd>
        <dt className="font-medium">Fixture ID</dt>
        <dd className="break-all">{item.source.fixtureId}</dd>
        <dt className="font-medium">Published</dt>
        <dd>{item.postedAt ? <Time value={item.postedAt} /> : "Unknown"}</dd>
        {item.tags.length > 0 && (
          <>
            <dt className="font-medium">Hashtags</dt>
            <dd className="wrap-anywhere">
              {item.tags.map((tag) => `#${tag}`).join(" · ")}
            </dd>
          </>
        )}
      </dl>
      {item.seenVersion !== item.version && (
        <p className="text-sm text-muted">
          The source was updated after this search.
        </p>
      )}
      <blockquote className="wrap-anywhere border-l-2 border-muted pl-4 whitespace-pre-wrap">
        {item.text ?? "Source text is unavailable."}
      </blockquote>
      <AssessmentPanel
        item={item}
        assessment={assessment}
        runId={runId}
        linkedDraft={linkedDraft}
        generation={generation}
      />
    </section>
  );
}

export default async function DiscoveryRunPage({
  params,
  searchParams,
}: PageProps<"/discovery/[runId]">) {
  const parsed = uuid.safeParse((await params).runId);
  if (!parsed.success) notFound();
  const runId = parsed.data;
  const path = `/discovery/${runId}`;
  const [session, query] = await Promise.all([
    requireOperator(path),
    searchParams,
  ]);
  if (session.status !== "ready")
    return (
      <Workspace current="/discovery">
        <Unavailable />
      </Workspace>
    );

  const options = parseResultOptions(runId, query);
  if (!options) {
    return (
      <Workspace current="/discovery">
        <h1 className="text-2xl font-bold">Search results</h1>
        <p role="alert">The result filters or page link are invalid.</p>
        <Link className="signal-link" href={path}>
          Reset result filters
        </Link>
      </Workspace>
    );
  }

  let run: Awaited<ReturnType<typeof getRun>>;
  let memberships: Awaited<ReturnType<typeof listMemberships>> = [];
  try {
    run = await getRun(session.client, session.actor.id, runId);
    // Read memberships once the run's finalization transaction is visible.
    if (run?.resultCount) {
      memberships = await listMemberships(
        session.client,
        session.actor.id,
        runId,
      );
    }
  } catch {
    return (
      <Workspace current="/discovery">
        <Unavailable />
      </Workspace>
    );
  }
  if (!run) notFound();
  const { items, nextCursor } = pageResults(memberships, options);
  const selected = options.conversation
    ? memberships.find(
        ({ conversation }) => conversation.id === options.conversation,
      )
    : undefined;
  if (options.conversation && !selected) notFound();

  let linkedDraft: Awaited<ReturnType<typeof getSourceDraft>> = null;
  // Only an eligible source without a linked draft shows a generation action,
  // so only then does model mode ask the loopback runtime for its state.
  let generation: GenerationMode = "disabled";
  if (selected?.assessment?.eligibility === "eligible") {
    try {
      linkedDraft = await getSourceDraft(
        session.client,
        session.actor.id,
        selected.conversation.id,
        selected.conversation.version,
      );
    } catch {
      return (
        <Workspace current="/discovery">
          <Unavailable />
        </Workspace>
      );
    }
    if (!linkedDraft && selected.conversation.text)
      generation = await generationMode();
  }

  const linkTo = (updates: Record<string, string>) => {
    const values = new URLSearchParams({
      ...(options.sort !== "returned" && { sort: options.sort }),
      ...(options.filter !== "all" && { filter: options.filter }),
      ...(options.limit !== 20 && { limit: String(options.limit) }),
      ...(typeof query.cursor === "string" && { cursor: query.cursor }),
      ...updates,
    });
    return values.size ? `${path}?${values}` : path;
  };

  const terminalRetry =
    run.errorCode !== "PROVIDER_AUTH" &&
    (run.status === "partial" ||
      run.status === "expired" ||
      run.status === "failed");
  return (
    <Workspace current="/discovery">
      <div className="space-y-3">
        <Link href="/discovery" className="signal-link text-sm">
          New search
        </Link>
        <h1 className="wrap-anywhere text-3xl font-bold tracking-tight">
          {run.query}
        </h1>
        <p className="text-sm text-muted">
          Synthetic Data · <Time value={run.startedAt} />
        </p>
      </div>
      <section
        aria-label="Search status"
        className="grid gap-3 rounded-lg border border-border bg-surface p-5"
      >
        <p role="status" className="font-semibold">
          {runLabels[run.status]}
        </p>
        <p className="text-sm text-muted">
          {run.resultCount} stored · {run.duplicateCount} duplicate
          {run.duplicateCount === 1 ? "" : "s"} · {run.invalidCount} invalid
        </p>
        {run.resultCount > 0 && (
          <p className="text-sm text-muted">
            {
              memberships.filter(
                ({ conversation }) => conversation.text !== null,
              ).length
            }{" "}
            currently available
          </p>
        )}
        {run.expiredSourceCount === null ? (
          <p className="text-sm text-muted">
            Expired sources skipped · Not recorded
          </p>
        ) : (
          run.expiredSourceCount > 0 && (
            <p className="text-sm text-muted">
              {run.expiredSourceCount} expired sources skipped at search time.
            </p>
          )
        )}
        {run.errorCode && <p>{issueMessages[run.errorCode]}</p>}
        {run.retryOf && (
          <Link
            href={`/discovery/${run.retryOf}`}
            className="signal-link text-sm"
          >
            Previous run
          </Link>
        )}
        {run.status === "running" && (
          <RefreshWhileRunning leaseExpiresAt={run.leaseExpiresAt} />
        )}
        {run.retryOf && (
          <Link
            className="signal-link w-fit text-sm"
            href={`/discovery/${run.retryOf}`}
          >
            Previous attempt
          </Link>
        )}
      </section>
      {terminalRetry && (
        <SearchForm
          operationKey={randomUUID()}
          retry={{ runId, query: run.query }}
        />
      )}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        {selected && (
          <div className="xl:col-start-2 xl:row-start-1">
            <SourceDetail
              item={selected.conversation}
              assessment={selected.assessment}
              runId={runId}
              linkedDraft={linkedDraft}
              generation={generation}
              closeHref={`${linkTo({})}#results-heading`}
            />
          </div>
        )}
        <section
          aria-labelledby="results-heading"
          className="min-w-0 space-y-4 xl:col-start-1 xl:row-start-1"
        >
          <h2
            id="results-heading"
            tabIndex={-1}
            className="text-lg font-semibold"
          >
            Results
          </h2>
          {run.resultCount > 0 && (
            <form action={path} className="flex flex-wrap items-end gap-3">
              <label className="grid gap-1 text-sm">
                Eligibility
                <select
                  name="filter"
                  defaultValue={options.filter}
                  className="signal-input"
                >
                  <option value="all">All</option>
                  <option value="unassessed">Unassessed</option>
                  <option value="eligible">Eligible</option>
                  <option value="view_only">View only</option>
                  <option value="excluded">Excluded</option>
                </select>
              </label>
              <label className="grid gap-1 text-sm">
                Sort
                <select
                  name="sort"
                  defaultValue={options.sort}
                  className="signal-input"
                >
                  <option value="returned">Returned order</option>
                  <option value="newest">Newest first</option>
                </select>
              </label>
              <button
                type="submit"
                className="min-h-11 rounded-md border border-muted px-3 py-2 text-sm hover:bg-surface"
              >
                Apply filters
              </button>
            </form>
          )}
          {items.length === 0 ? (
            <p className="text-muted">
              {run.status === "running"
                ? "Results will appear when the search finishes."
                : options.filter !== "all" && memberships.length > 0
                  ? "No results match these filters."
                  : run.resultCount > 0
                    ? "No saved conversations are available on this page."
                    : (run.expiredSourceCount ?? 0) > 0
                      ? "Matching sources expired before they could be saved."
                      : run.status === "succeeded"
                        ? "No conversations matched your search."
                        : "This search has no stored results."}
            </p>
          ) : (
            <ol className="grid gap-3" aria-label="Conversations">
              {items.map((item) => (
                <li
                  key={item.id}
                  className="grid min-w-0 gap-2 rounded-lg border border-border bg-surface p-4"
                >
                  <p className="text-xs font-medium text-muted">
                    <span>{item.source.label}</span> ·{" "}
                    {eligibilityLabels[item.eligibility]}
                  </p>
                  <p className="wrap-anywhere line-clamp-3">
                    {item.text ?? "Source text is unavailable."}
                  </p>
                  <Link
                    href={`${linkTo({ conversation: item.id })}#source-heading`}
                    prefetch={false}
                    aria-current={
                      selected && selected.conversation.id === item.id
                        ? "true"
                        : undefined
                    }
                    className="signal-link w-fit text-sm"
                  >
                    Open conversation
                    <span className="sr-only"> {item.source.fixtureId}</span>
                  </Link>
                </li>
              ))}
            </ol>
          )}
          {nextCursor && (
            <Link href={linkTo({ cursor: nextCursor })} className="signal-link">
              Next results
            </Link>
          )}
        </section>
      </div>
    </Workspace>
  );
}
