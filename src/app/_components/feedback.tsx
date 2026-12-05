import { issueMessages, type Issue } from "../../domain/discovery";

export function Feedback({ issue, id }: { issue: Issue; id?: string }) {
  return (
    <div
      id={id}
      role="alert"
      className="space-y-1 rounded-md border border-border bg-surface px-4 py-3"
    >
      <p>{issue.message}</p>
      {issue.retryAfterSeconds !== undefined && (
        <p className="text-sm text-muted">
          Try again in {issue.retryAfterSeconds} seconds.
        </p>
      )}
      <p className="break-all text-xs text-muted">
        Reference {issue.requestId}
      </p>
    </div>
  );
}

export function Unavailable() {
  return (
    <p role="alert" className="rounded-md border border-border bg-surface p-4">
      {issueMessages.UNAVAILABLE}
    </p>
  );
}
