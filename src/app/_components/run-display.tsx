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

const milliseconds = new Intl.NumberFormat("en", {
  style: "unit",
  unit: "millisecond",
});
const seconds = new Intl.NumberFormat("en", {
  style: "unit",
  unit: "second",
  maximumFractionDigits: 1,
});
const minutes = new Intl.NumberFormat("en", {
  style: "unit",
  unit: "minute",
  maximumFractionDigits: 1,
});

export function durationLabel(startedAt: string, finishedAt: string) {
  const elapsed = Math.max(0, Date.parse(finishedAt) - Date.parse(startedAt));
  if (elapsed < 1_000) return milliseconds.format(elapsed);
  if (elapsed < 60_000) return seconds.format(elapsed / 1_000);
  return minutes.format(elapsed / 60_000);
}
