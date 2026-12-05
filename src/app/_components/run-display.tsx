import type { RunStatus } from "../../domain/discovery";

export const runLabels: Record<RunStatus, string> = {
  running: "Running",
  succeeded: "Completed",
  partial: "Partial results",
  failed: "Failed",
  expired: "Expired",
};

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

export function Time({ value }: { value: string }) {
  return <time dateTime={value}>{dateFormat.format(new Date(value))} UTC</time>;
}
