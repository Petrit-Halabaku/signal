import { logConflict } from "../log-conflict";
import { createHash, randomUUID } from "node:crypto";
import {
  issueMessages,
  type ErrorCode,
  type Result,
} from "../../domain/discovery";
import {
  allowsDraftText,
  canApproveWording,
  reviewContext,
  reviewRequest,
  type Draft,
  type ReviewDecision,
  type ReviewRequest,
  type ReviewTarget,
} from "../../domain/draft";

export type ReviewResult = Draft | ReviewDecision;
export const reviewFailures = [
  "INVALID_INPUT",
  "NOT_FOUND",
  "CONFLICT",
  "STALE_SOURCE",
  "INELIGIBLE",
] as const;

export type ReviewStore = {
  getTarget(ownerId: string, draftId: string): Promise<ReviewTarget | null>;
  record(input: {
    ownerId: string;
    requestId: string;
    inputHash: string;
    request: ReviewRequest;
  }): Promise<
    | { draft: Draft }
    | { decision: ReviewDecision }
    | { code: (typeof reviewFailures)[number] }
  >;
};

export async function reviewDraft(
  actor: { id: string } | null,
  input: unknown,
  store: ReviewStore,
): Promise<Result<ReviewResult>> {
  const requestId = randomUUID();
  const fail = (code: ErrorCode): Result<ReviewResult> => {
    logConflict("review", code, requestId);
    return {
      ok: false,
      error: {
        code,
        requestId,
        message:
          code === "CONFLICT"
            ? "The saved revision changed or this submission was already used. Refresh Review before deciding."
            : issueMessages[code],
      },
    };
  };

  if (!actor) return fail("UNAUTHENTICATED");
  const parsed = reviewRequest.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT");
  const request = parsed.data;
  if (request.action === "edit") {
    request.text = request.text.replace(/\r\n/g, "\n").trim().normalize("NFC");
    if (!allowsDraftText(request.text)) return fail("UNSAFE_DRAFT");
  }

  try {
    const target = await store.getTarget(actor.id, request.draftId);
    if (!target) return fail("NOT_FOUND");
    if (target.draft.revision !== request.expectedRevision)
      return fail("CONFLICT");
    // Historical revisions can only replay a receipt. The transaction checks pending state before inserting anything.
    if (target.draft.state === "pending") {
      const checked = reviewContext(target, request);
      if ("code" in checked) return fail(checked.code);
      if (
        request.action === "approve" &&
        !canApproveWording(target.draft, checked.context)
      )
        return fail("UNSAFE_DRAFT");
    }

    const receipt = await store.record({
      ownerId: actor.id,
      requestId,
      request,
      inputHash: createHash("sha256")
        .update(JSON.stringify(request))
        .digest("hex"),
    });
    if ("code" in receipt) return fail(receipt.code);
    return {
      ok: true,
      data: "draft" in receipt ? receipt.draft : receipt.decision,
    };
  } catch {
    console.warn(
      JSON.stringify({
        action: "review.unavailable",
        requestId,
        code: "UNAVAILABLE",
      }),
    );
    return fail("UNAVAILABLE");
  }
}
