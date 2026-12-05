import type { Metadata } from "next";
import Link from "next/link";
import { parseHistoryOptions } from "../../features/discovery/read-options";
import { requireOperator } from "../../server/auth/session";
import { listRuns } from "../../server/persistence/discovery";
import { Unavailable } from "../_components/feedback";
import { runLabels, Time } from "../_components/run-display";
import { Workspace } from "../_components/workspace";

export const metadata: Metadata = {
  title: "Search History | SIGNAL",
  robots: { index: false, follow: false },
};

export default async function HistoryPage({
  searchParams,
}: PageProps<"/history">) {
  const [session, query] = await Promise.all([
    requireOperator("/history"),
    searchParams,
  ]);
  const heading = (
    <h1 className="text-3xl font-bold tracking-tight">Search History</h1>
  );
  if (session.status !== "ready")
    return (
      <Workspace current="/history">
        {heading}
        <Unavailable />
      </Workspace>
    );

  const options = parseHistoryOptions(query);
  if (!options)
    return (
      <Workspace current="/history">
        {heading}
        <p role="alert">This history page link is invalid.</p>
        <Link className="signal-link" href="/history">
          Reset Search History
        </Link>
      </Workspace>
    );

  let runs: Awaited<ReturnType<typeof listRuns>>;
  try {
    runs = await listRuns(session.client, session.actor.id, options);
  } catch {
    return (
      <Workspace current="/history">
        {heading}
        <Unavailable />
      </Workspace>
    );
  }

  return (
    <Workspace current="/history">
      {heading}
      {runs.items.length === 0 ? (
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
          {runs.items.map((run) => (
            <li
              key={run.id}
              className="grid gap-2 rounded-lg border border-border bg-surface p-4 sm:grid-cols-[minmax(0,1fr)_auto]"
            >
              <div className="min-w-0">
                <Link
                  href={`/discovery/${run.id}`}
                  prefetch={false}
                  className="signal-link wrap-anywhere"
                >
                  {run.query}
                </Link>
                <p className="mt-1 text-sm text-muted">
                  Synthetic Data · <Time value={run.startedAt} />
                </p>
              </div>
              <p className="self-center text-sm">
                {runLabels[run.status]} · {run.resultCount} stored
              </p>
            </li>
          ))}
        </ul>
      )}
      {runs.nextCursor && (
        <Link
          href={`/history?${new URLSearchParams({ cursor: runs.nextCursor, ...(options.status && { status: options.status }), ...(options.limit !== 20 && { limit: String(options.limit) }) })}`}
          className="signal-link"
        >
          Older searches
        </Link>
      )}
    </Workspace>
  );
}
