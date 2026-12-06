import type { ErrorCode } from "../domain/discovery";
import { uuid } from "../domain/discovery-input";

export function logConflict(
  workflow: "discovery" | "assessment" | "draft" | "review",
  code: ErrorCode,
  requestId: string,
) {
  if (code !== "CONFLICT" && code !== "STALE_SOURCE") return;
  const reference = uuid.safeParse(requestId);
  console.info(
    JSON.stringify({
      action: `${workflow}.rejected`,
      code,
      ...(reference.success && { requestId: reference.data }),
    }),
  );
}
