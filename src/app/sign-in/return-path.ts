import { uuid } from "../../domain/discovery-input";

export function returnPath(value: unknown) {
  if (value === "/settings" || value === "/history?tab=audit") return value;
  if (value === "/history" || value === "/discovery" || value === "/review")
    return value;
  if (typeof value === "string" && value.startsWith("/review?draft=")) {
    const draftId = uuid.safeParse(value.slice("/review?draft=".length));
    if (draftId.success) return `/review?draft=${draftId.data}`;
  }
  if (typeof value === "string" && value.startsWith("/discovery/")) {
    const runId = uuid.safeParse(value.slice("/discovery/".length));
    if (runId.success) return `/discovery/${runId.data}`;
  }
  return "/discovery";
}
