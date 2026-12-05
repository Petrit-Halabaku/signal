import { uuid } from "../../domain/discovery-input";

export function returnPath(value: unknown) {
  if (value === "/history" || value === "/discovery") return value;
  if (typeof value === "string" && value.startsWith("/discovery/")) {
    const runId = uuid.safeParse(value.slice("/discovery/".length));
    if (runId.success) return `/discovery/${runId.data}`;
  }
  return "/discovery";
}
