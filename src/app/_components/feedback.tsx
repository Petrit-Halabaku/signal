import { issueMessages, type Issue } from "../../domain/discovery";
import { AlertIcon } from "./ui/icons";

const alertClass =
  "flex gap-3 rounded-signal-sm border border-critical/40 bg-critical-tint px-4 py-3 text-foreground";

export function Feedback({ issue, id }: { issue: Issue; id?: string }) {
  return (
    <div id={id} role="alert" className={alertClass}>
      <AlertIcon className="mt-0.5 size-4 shrink-0 text-critical" />
      <div className="min-w-0 space-y-1">
        <p className="font-medium">{issue.message}</p>
        {issue.retryAfterSeconds !== undefined && (
          <p className="text-sm">
            Try again in {issue.retryAfterSeconds} seconds.
          </p>
        )}
        <p className="font-mono text-xs break-all">
          Reference {issue.requestId}
        </p>
      </div>
    </div>
  );
}

export function Unavailable() {
  return (
    <div role="alert" className={alertClass}>
      <AlertIcon className="mt-0.5 size-4 shrink-0 text-critical" />
      <p>{issueMessages.UNAVAILABLE}</p>
    </div>
  );
}
