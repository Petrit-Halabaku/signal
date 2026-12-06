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
import { requireOperator } from "../../server/auth/session";
import { listAudit } from "../../server/persistence/audit";
import { listRuns } from "../../server/persistence/discovery";
import { assessmentReasonLabels } from "../_components/assessment-reason-labels";
import { reasonLabels as reviewReasonLabels } from "../review/labels";
import { Unavailable } from "../_components/feedback";
import { durationLabel, runLabels, Time } from "../_components/run-display";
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
      <form action="/history" className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-sm">
          Search status
          <select
            name="status"
            defaultValue={options.status ?? ""}
            className="signal-input"
          >
            <option value="">All statuses</option>
            {runStatuses.map((status) => (
              <option key={status} value={status}>
                {runLabels[status]}
              </option>
            ))}
          </select>
        </label>
        <button className="signal-button">Apply status</button>
      </form>
      {data.items.length === 0 ? (
        <p className="text-muted">
          {options.status
            ? "No saved searches match this status."
            : "Your saved searches will appear here."}{" "}
          <Link href="/discovery" className="signal-link">
            Open Discovery
          </Link>
        </p>
      ) : (
        <ul className="grid gap-3" aria-label="Saved searches">
          {data.items.map((run) => (
            <li
              key={run.id}
              className="space-y-1 rounded-lg border border-border bg-surface p-4"
            >
              <Link
                href={`/discovery/${run.id}`}
                prefetch={false}
                className="signal-link wrap-anywhere"
              >
                {run.query}
              </Link>
              <p className="text-sm text-muted">
                Synthetic Data · <Time value={run.startedAt} />
              </p>
              <p className="text-sm">
                {runLabels[run.status]} · {run.resultCount} stored ·{" "}
                {run.availableCount} currently available
              </p>
              {run.finishedAt && (
                <p className="text-sm text-muted">
                  Duration {durationLabel(run.startedAt, run.finishedAt)}
                </p>
              )}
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
            </li>
          ))}
        </ul>
      )}
      {data.nextCursor && (
        <Link
          className="signal-link"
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
      <h2 className="text-lg font-semibold">Audit history</h2>
      {data.items.length === 0 ? (
        <p className="text-muted">No audit events to display.</p>
      ) : (
        <ol className="grid gap-3" aria-label="Audit events">
          {data.items.map((event) => (
            <li
              key={event.id}
              className="space-y-1 rounded-lg border border-border bg-surface p-4"
            >
              <p className="font-medium">
                {eventLabels[event.action] ?? "Recorded event"}
              </p>
              <p className="text-sm">
                {event.previousState &&
                  `${event.previousState.replaceAll("_", " ")} → `}
                {event.nextState.replaceAll("_", " ")}
              </p>
              <p className="text-sm text-muted">
                <Time value={event.at} />
                {event.reason && ` · ${auditReason(event.reason)}`}
              </p>
              {event.reason && (
                <p className="break-all text-xs text-muted">
                  Reference {event.requestId}
                </p>
              )}
            </li>
          ))}
        </ol>
      )}
      {data.nextCursor && (
        <Link
          className="signal-link"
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
      <h1 className="text-3xl font-bold tracking-tight">Search History</h1>
      <nav aria-label="History views" className="flex flex-wrap gap-4">
        <Link
          className="signal-link"
          href="/history"
          aria-current={isAudit ? undefined : "page"}
        >
          Search runs
        </Link>
        <Link
          className="signal-link"
          href="/history?tab=audit"
          aria-current={isAudit ? "page" : undefined}
        >
          Audit events
        </Link>
      </nav>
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
