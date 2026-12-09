import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import {
  issueMessages,
  runStatuses,
  type ErrorCode,
} from "../../domain/discovery";
import {
  parseAuditOptions,
  parseHistoryOptions,
  type AuditOptions,
  type HistoryOptions,
} from "../../features/discovery/read-options";
import { sources } from "../../domain/discovery";
import { requireOperator } from "../../server/auth/session";
import { listAudit } from "../../server/persistence/audit";
import { listRuns } from "../../server/persistence/discovery";
import { assessmentReasonLabels } from "../_components/assessment-reason-labels";
import { reasonLabels as reviewReasonLabels } from "../review/labels";
import { Unavailable } from "../_components/feedback";
import { durationLabel, runLabels, Time } from "../_components/run-display";
import { Badge } from "../_components/ui/badge";
import { EmptyState } from "../_components/ui/empty-state";
import { PageHeader, SectionTitle } from "../_components/ui/page-header";
import { TabNav } from "../_components/ui/tab-nav";
import type { Tone } from "../_components/ui/tone";
import { Workspace } from "../_components/workspace";

export const metadata: Metadata = {
  title: "Search History | SIGNAL",
  robots: { index: false, follow: false },
};

const eventLabels: Record<string, string> = {
  "discovery.started": "Search started",
  "discovery.finished": "Search finished",
  "assessment.recorded": "Assessment recorded",
  "draft.generated": "Draft generated",
  "draft.generation_failed": "Draft generation failed",
  "draft.edited": "Draft edited",
  "draft.regenerated": "Draft regenerated",
  "draft.regeneration_failed": "Draft regeneration failed",
  "draft.decided": "Review decision recorded",
  "draft.withdrawn": "Draft withdrawn",
  "retention.purged": "Expired data purged",
};

const runTones: Record<keyof typeof runLabels, Tone> = {
  running: "neutral",
  succeeded: "positive",
  partial: "caution",
  failed: "critical",
  expired: "caution",
};

const auditReasons: Record<string, string> = {
  ...assessmentReasonLabels,
  ...reviewReasonLabels,
};

function auditReason(code: string) {
  return (
    auditReasons[code] ?? issueMessages[code as ErrorCode] ?? "Reason recorded"
  );
}

function RunHistory({
  data,
  options,
}: {
  data: Awaited<ReturnType<typeof listRuns>>;
  options: HistoryOptions;
}) {
  return (
    <>
      <form
        action="/history"
        className="flex w-fit max-w-full flex-wrap items-end gap-3 rounded-signal border border-border bg-surface-sunken p-3"
      >
        <label className="grid gap-1 text-xs font-medium text-muted">
          Search status
          <select
            name="status"
            defaultValue={options.status ?? ""}
            className="signal-input text-sm text-foreground"
          >
            <option value="">All statuses</option>
            {runStatuses.map((status) => (
              <option key={status} value={status}>
                {runLabels[status]}
              </option>
            ))}
          </select>
        </label>
        <button className="signal-button-secondary text-sm">
          Apply status
        </button>
      </form>
      {data.items.length === 0 ? (
        <EmptyState>
          <p>
            {options.status
              ? "No saved searches match this status."
              : "Your saved searches will appear here."}{" "}
            <Link href="/discovery" className="signal-link text-foreground">
              Open Discovery
            </Link>
          </p>
        </EmptyState>
      ) : (
        <ul
          className="divide-y divide-border overflow-hidden rounded-signal border border-border bg-surface shadow-raised"
          aria-label="Saved searches"
        >
          {data.items.map((run) => (
            <li
              key={run.id}
              className="grid gap-x-6 gap-y-2 p-4 transition-colors duration-(--signal-duration-fast) hover:bg-surface-sunken sm:grid-cols-[minmax(0,1fr)_auto] sm:px-5"
            >
              <div className="grid min-w-0 gap-1">
                <Link
                  href={`/discovery/${run.id}`}
                  prefetch={false}
                  className="signal-link w-fit font-semibold wrap-anywhere"
                >
                  {run.query}
                </Link>
                <p className="font-mono text-xs text-muted">
                  {sources[run.provider].label} · <Time value={run.startedAt} />
                </p>
                {run.expiredSourceCount === null ? (
                  <p className="text-sm text-muted">
                    Expired sources skipped · Not recorded
                  </p>
                ) : (
                  run.expiredSourceCount > 0 && (
                    <p className="text-sm text-muted">
                      {run.expiredSourceCount} expired sources skipped at search
                      time
                    </p>
                  )
                )}
                {run.errorCode && (
                  <p className="text-sm text-muted">
                    {issueMessages[run.errorCode]}
                  </p>
                )}
              </div>
              <div className="grid content-start gap-1.5 sm:justify-items-end sm:text-right">
                <Badge tone={runTones[run.status]}>
                  {runLabels[run.status]}
                </Badge>
                <p className="font-mono text-xs">
                  {run.resultCount} stored · {run.availableCount} currently
                  available
                </p>
                {run.finishedAt && (
                  <p className="font-mono text-xs text-muted">
                    Duration {durationLabel(run.startedAt, run.finishedAt)}
                  </p>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {data.nextCursor && (
        <Link
          className="signal-button-secondary w-fit text-sm"
          href={`/history?${new URLSearchParams({
            cursor: data.nextCursor,
            ...(options.status && { status: options.status }),
            ...(options.limit !== 20 && { limit: String(options.limit) }),
          })}`}
        >
          Older searches
        </Link>
      )}
    </>
  );
}

function AuditHistory({
  data,
  options,
}: {
  data: Awaited<ReturnType<typeof listAudit>>;
  options: AuditOptions;
}) {
  return (
    <>
      <SectionTitle>Audit history</SectionTitle>
      {data.items.length === 0 ? (
        <EmptyState>
          <p>No audit events to display.</p>
        </EmptyState>
      ) : (
        <ol className="relative grid gap-0" aria-label="Audit events">
          {data.items.map((event) => (
            <li
              key={event.id}
              className="relative grid gap-1 border-l border-border pb-6 pl-6 last:pb-0"
            >
              <span
                aria-hidden="true"
                className="absolute top-1.5 -left-[5px] size-2.5 rounded-full border-2 border-canvas bg-control-border"
              />
              <p className="font-medium">
                {eventLabels[event.action] ?? "Recorded event"}
              </p>
              <p className="font-mono text-xs">
                {event.previousState &&
                  `${event.previousState.replaceAll("_", " ")} → `}
                {event.nextState.replaceAll("_", " ")}
              </p>
              <p className="text-sm text-muted">
                <Time value={event.at} />
                {event.reason && ` · ${auditReason(event.reason)}`}
              </p>
              {event.reason && (
                <p className="font-mono text-xs break-all text-muted">
                  Reference {event.requestId}
                </p>
              )}
            </li>
          ))}
        </ol>
      )}
      {data.nextCursor && (
        <Link
          className="signal-button-secondary w-fit text-sm"
          href={`/history?${new URLSearchParams({
            tab: "audit",
            cursor: data.nextCursor,
            ...(options.entityId && { entityId: options.entityId }),
            ...(options.limit !== 20 && { limit: String(options.limit) }),
          })}`}
        >
          Older audit events
        </Link>
      )}
    </>
  );
}

export default async function HistoryPage({
  searchParams,
}: PageProps<"/history">) {
  const { tab, ...query } = await searchParams;
  const isAudit = tab === "audit";
  const session = await requireOperator(
    isAudit ? "/history?tab=audit" : "/history",
  );
  return (
    <Workspace current="/history">
      <PageHeader
        eyebrow="Records"
        title="Search History"
        description="Reopen stored searches and follow every recorded action. Stored results and currently available sources are counted separately."
      />
      <TabNav
        label="History views"
        items={[
          { href: "/history", label: "Search runs", current: !isAudit },
          {
            href: "/history?tab=audit",
            label: "Audit events",
            current: isAudit,
          },
        ]}
      />
      <Suspense
        fallback={
          <p role="status" className="text-muted">
            Loading history…
          </p>
        }
      >
        <HistoryContent session={session} tab={tab} query={query} />
      </Suspense>
    </Workspace>
  );
}

async function HistoryContent({
  session,
  tab,
  query,
}: {
  session: Awaited<ReturnType<typeof requireOperator>>;
  tab: string | string[] | undefined;
  query: Record<string, string | string[] | undefined>;
}) {
  if (session.status !== "ready") return <Unavailable />;
  const { client, actor } = session;
  const isAudit = tab === "audit";
  const audit = isAudit ? parseAuditOptions(query) : null;
  const runs =
    tab === undefined || tab === "runs"
      ? parseHistoryOptions(
          query.status === "" ? { ...query, status: undefined } : query,
        )
      : null;
  if (audit) {
    const data = await listAudit(client, actor.id, audit).catch(() => null);
    return data ? (
      <AuditHistory data={data} options={audit} />
    ) : (
      <Unavailable />
    );
  }
  if (runs) {
    const data = await listRuns(client, actor.id, runs).catch(() => null);
    return data ? <RunHistory data={data} options={runs} /> : <Unavailable />;
  }
  return (
    <>
      <p role="alert">This history page link is invalid.</p>
      <Link
        className="signal-link"
        href={isAudit ? "/history?tab=audit" : "/history"}
      >
        Reset history
      </Link>
    </>
  );
}
