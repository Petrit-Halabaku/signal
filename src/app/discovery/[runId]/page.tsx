import { randomUUID } from "node:crypto";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  issueMessages,
  sources,
  type Conversation,
} from "../../../domain/discovery";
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
import { Badge } from "../../_components/ui/badge";
import { Card } from "../../_components/ui/card";
import { EmptyState } from "../../_components/ui/empty-state";
import { ArrowLeftIcon, CloseIcon } from "../../_components/ui/icons";
import { MetaList } from "../../_components/ui/meta-list";
import { Pagination } from "../../_components/ui/pagination";
import { PageHeader, SectionTitle } from "../../_components/ui/page-header";
import type { Tone } from "../../_components/ui/tone";
import { Workspace } from "../../_components/workspace";
import { SearchForm } from "../search-form";
import { SourceHeading } from "./source-heading";
import {
  AssessmentPanel,
  eligibilityLabels,
  eligibilityTones,
} from "./assessment-panel";
import { RefreshWhileRunning } from "./progress";

export const metadata: Metadata = {
  title: "Search results | SIGNAL",
  robots: { index: false, follow: false },
};

const runTones: Record<keyof typeof runLabels, Tone> = {
  running: "neutral",
  succeeded: "positive",
  partial: "caution",
  failed: "critical",
  expired: "caution",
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
    <Card
      as="section"
      id="source-detail"
      aria-labelledby="source-heading"
      className="grid gap-5 xl:sticky xl:top-8"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="grid gap-1">
          <span className="signal-eyebrow">Selected conversation</span>
          <SourceHeading conversationId={item.id} />
        </div>
        <Link
          href={closeHref}
          className="signal-link inline-flex items-center gap-1.5 text-sm"
        >
          <CloseIcon className="size-4" />
          Close source
        </Link>
      </div>
      <MetaList
        items={[
          { term: "Source", value: item.source.label },
          item.source.url
            ? {
                term: "Original post",
                value: (
                  <a
                    href={item.source.url}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="signal-link wrap-anywhere"
                  >
                    Open on {item.source.label}
                  </a>
                ),
              }
            : {
                term: "Fixture ID",
                value: item.source.externalId,
                mono: true,
              },
          {
            term: "Published",
            value: item.postedAt ? <Time value={item.postedAt} /> : "Unknown",
          },
          ...(item.tags.length > 0
            ? [
                {
                  term: "Hashtags",
                  value: item.tags.map((tag) => `#${tag}`).join(" · "),
                },
              ]
            : []),
        ]}
      />
      {item.seenVersion !== item.version && (
        <p className="text-sm text-caution">
          The source was updated after this search.
        </p>
      )}
      <blockquote className="signal-quote text-[1.0625rem] leading-relaxed">
        {item.text ?? "Source text is unavailable."}
      </blockquote>
      {!item.source.synthetic && (
        <p className="text-sm text-muted">
          Live post. It is assessed by policy rules only, drafted by the local
          model on this computer, and deleted 24 hours after the search.
        </p>
      )}
      <AssessmentPanel
        item={item}
        assessment={assessment}
        runId={runId}
        linkedDraft={linkedDraft}
        generation={generation}
      />
    </Card>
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
        <PageHeader title="Search results" />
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
  const { items, page, pageCount, total } = pageResults(memberships, options);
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

  const linkTo = (updates: Record<string, string>, onPage = page) => {
    const values = new URLSearchParams({
      ...(options.sort !== "returned" && { sort: options.sort }),
      ...(options.filter !== "all" && { filter: options.filter }),
      ...(options.limit !== 20 && { limit: String(options.limit) }),
      ...(onPage > 1 && { page: String(onPage) }),
      ...updates,
    });
    return values.size ? `${path}?${values}` : path;
  };
  const pageHref = (number: number) => `${linkTo({}, number)}#results-heading`;

  const terminalRetry =
    run.errorCode !== "PROVIDER_AUTH" &&
    (run.status === "partial" ||
      run.status === "expired" ||
      run.status === "failed");
  return (
    <Workspace current="/discovery">
      <PageHeader
        eyebrow={
          <Link
            href="/discovery"
            className="signal-link inline-flex items-center gap-1.5 font-sans text-sm tracking-normal normal-case"
          >
            <ArrowLeftIcon className="size-4" />
            New search
          </Link>
        }
        title={run.query}
        titleClassName="wrap-anywhere"
        description={
          <p className="font-mono text-xs">
            {sources[run.provider].label} · <Time value={run.startedAt} />
          </p>
        }
      />
      <Card
        as="section"
        aria-label="Search status"
        className="grid gap-3 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-start sm:gap-x-6"
      >
        <Badge
          as="p"
          role="status"
          tone={runTones[run.status]}
          pulse={run.status === "running"}
          className="text-sm"
        >
          {runLabels[run.status]}
        </Badge>
        <div className="grid gap-1.5 text-sm text-muted">
          <p className="font-mono text-[0.8125rem] text-foreground">
            {run.resultCount} stored · {run.duplicateCount} duplicate
            {run.duplicateCount === 1 ? "" : "s"} · {run.invalidCount} invalid
          </p>
          {run.resultCount > 0 && (
            <p>
              {
                memberships.filter(
                  ({ conversation }) => conversation.text !== null,
                ).length
              }{" "}
              currently available
            </p>
          )}
          {run.expiredSourceCount === null ? (
            <p>Expired sources skipped · Not recorded</p>
          ) : (
            run.expiredSourceCount > 0 && (
              <p>
                {run.expiredSourceCount} expired sources skipped at search time.
              </p>
            )
          )}
          {run.errorCode && (
            <p className="text-foreground">{issueMessages[run.errorCode]}</p>
          )}
          {run.retryOf && (
            <Link
              href={`/discovery/${run.retryOf}`}
              className="signal-link w-fit"
            >
              Previous run
            </Link>
          )}
          {run.status === "running" && (
            <RefreshWhileRunning leaseExpiresAt={run.leaseExpiresAt} />
          )}
        </div>
      </Card>
      {terminalRetry && (
        <SearchForm
          operationKey={randomUUID()}
          retry={{ runId, query: run.query, provider: run.provider }}
        />
      )}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        {!selected && items.length > 0 && (
          <p className="hidden rounded-signal border border-dashed border-control-border/60 px-6 py-10 text-center text-sm text-muted xl:col-start-2 xl:row-start-1 xl:block">
            Open a conversation to read its source and assess eligibility.
          </p>
        )}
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
          className="grid min-w-0 gap-4 xl:col-start-1 xl:row-start-1"
        >
          <SectionTitle
            id="results-heading"
            tabIndex={-1}
            aside={
              run.resultCount > 0 && (
                <span className="font-mono text-xs text-muted">
                  {items.length} shown
                </span>
              )
            }
          >
            Results
          </SectionTitle>
          {run.resultCount > 0 && (
            <form
              action={path}
              className="flex flex-wrap items-end gap-3 rounded-signal border border-border bg-surface-sunken p-3"
            >
              <label className="grid gap-1 text-xs font-medium text-muted">
                Eligibility
                <select
                  name="filter"
                  defaultValue={options.filter}
                  className="signal-input text-sm text-foreground"
                >
                  <option value="all">All</option>
                  <option value="unassessed">Unassessed</option>
                  <option value="eligible">Eligible</option>
                  <option value="view_only">View only</option>
                  <option value="excluded">Excluded</option>
                </select>
              </label>
              <label className="grid gap-1 text-xs font-medium text-muted">
                Sort
                <select
                  name="sort"
                  defaultValue={options.sort}
                  className="signal-input text-sm text-foreground"
                >
                  <option value="returned">Returned order</option>
                  <option value="newest">Newest first</option>
                </select>
              </label>
              <button type="submit" className="signal-button-secondary text-sm">
                Apply filters
              </button>
            </form>
          )}
          {items.length === 0 ? (
            <EmptyState>
              <p>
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
            </EmptyState>
          ) : (
            <ol className="grid gap-2.5" aria-label="Conversations">
              {items.map((item) => (
                <li
                  key={item.id}
                  className="signal-card grid min-w-0 gap-3 p-4 transition-[border-color] duration-(--signal-duration-fast) hover:border-control-border has-[a[aria-current=true]]:border-l-2 has-[a[aria-current=true]]:border-l-action"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-muted">
                      {item.source.label}
                    </span>
                    <Badge tone={eligibilityTones[item.eligibility]}>
                      {eligibilityLabels[item.eligibility]}
                    </Badge>
                  </div>
                  <p className="line-clamp-3 wrap-anywhere">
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
                    <span className="sr-only"> {item.source.externalId}</span>
                  </Link>
                </li>
              ))}
            </ol>
          )}
          {total > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted">
                Showing {Math.min((page - 1) * options.limit + 1, total)}–
                {Math.min(page * options.limit, total)} of {total}
              </p>
              <Pagination page={page} pageCount={pageCount} href={pageHref} />
            </div>
          )}
        </section>
      </div>
    </Workspace>
  );
}
