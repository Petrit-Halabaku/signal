import { createHash, randomUUID } from "node:crypto";
import {
  policyVersion,
  verifiedDraftContext,
  type Assessment,
  type AssessmentSource,
} from "../../domain/assessment";
import {
  issueMessages,
  type ErrorCode,
  type Result,
} from "../../domain/discovery";
import {
  draftPolicyVersion,
  draftPromptVersion,
  draftRequest,
  fixtureDraftModel,
  validateFixtureDraft,
  type Draft,
  type DraftAdapter,
  type DraftContext,
  type DraftRequest,
  type ValidatedDraft,
} from "../../domain/draft";

export const draftFailures = [
  "INVALID_INPUT",
  "NOT_FOUND",
  "STALE_SOURCE",
  "INELIGIBLE",
  "INVALID_OUTPUT",
  "UNSAFE_DRAFT",
  "AI_FAILED",
  "CONFLICT",
  "BUSY",
  "RATE_LIMITED",
] as const;

type DraftRejection = {
  code: (typeof draftFailures)[number];
  requestId?: string;
  retryAfterSeconds?: number;
};
type DraftReceipt = { draft: Draft } | DraftRejection;

export type DraftStore = {
  getSubject(
    ownerId: string,
    request: DraftRequest,
  ): Promise<{ source: AssessmentSource; current: Assessment | null } | null>;
  reserve(input: {
    ownerId: string;
    request: DraftRequest;
    requestId: string;
    inputHash: string;
  }): Promise<{ executionId: string } | DraftReceipt>;
  finish(input: {
    ownerId: string;
    executionId: string;
    output: ValidatedDraft;
  }): Promise<DraftReceipt>;
};

const draftMessages: Partial<Record<ErrorCode, string>> = {
  BUSY: "A draft attempt is already running. Try again shortly.",
  RATE_LIMITED: "The draft attempt limit has been reached.",
  CONFLICT:
    "This draft request conflicts with an existing submission. Reopen the source or check Review.",
  INVALID_OUTPUT:
    "The draft could not be grounded in verified source evidence.",
  STALE_SOURCE:
    "The source changed or expired. Reopen it and check its eligibility.",
};

async function proposeDraft(
  adapter: DraftAdapter,
  context: DraftContext,
): Promise<ValidatedDraft> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const output = await Promise.race([
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          controller.abort();
          reject(new Error("Draft attempt expired"));
        }, 6_000);
      }),
      Promise.resolve().then(() => adapter(context, controller.signal)),
    ]);
    return validateFixtureDraft(context, output);
  } catch {
    return { code: "AI_FAILED" };
  } finally {
    clearTimeout(timer);
  }
}

export async function generateDraft(
  actor: { id: string } | null,
  input: unknown,
  { store, adapter }: { store: DraftStore; adapter: DraftAdapter | null },
): Promise<Result<Draft>> {
  const requestId = randomUUID();
  const fail = (code: ErrorCode, details?: DraftRejection): Result<Draft> => ({
    ok: false,
    error: {
      code,
      message: draftMessages[code] ?? issueMessages[code],
      requestId: details?.requestId ?? requestId,
      retryAfterSeconds: details?.retryAfterSeconds,
    },
  });
  const result = (receipt: DraftReceipt): Result<Draft> =>
    "code" in receipt
      ? fail(receipt.code, receipt)
      : { ok: true, data: receipt.draft };

  if (!actor) return fail("UNAUTHENTICATED");
  const parsed = draftRequest.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT");
  if (!adapter) return fail("AI_DISABLED");

  const request = parsed.data;
  try {
    const subject = await store.getSubject(actor.id, request);
    if (!subject) return fail("NOT_FOUND");
    if (
      subject.source.sourceVersion !== request.sourceVersion ||
      !subject.source.text
    )
      return fail("STALE_SOURCE");

    const { current } = subject;
    if (current?.eligibility !== "eligible") return fail("INELIGIBLE");
    if (current.id !== request.assessmentId) return fail("STALE_SOURCE");
    const context = verifiedDraftContext(subject.source, current);
    if (!context) return fail("INVALID_OUTPUT");

    const inputHash = createHash("sha256")
      .update(
        JSON.stringify([
          request.runId,
          request.conversationId,
          request.sourceVersion,
          request.assessmentId,
          policyVersion,
          fixtureDraftModel,
          draftPromptVersion,
          draftPolicyVersion,
        ]),
      )
      .digest("hex");
    const reservation = await store.reserve({
      ownerId: actor.id,
      request,
      requestId,
      inputHash,
    });
    if (!("executionId" in reservation)) return result(reservation);

    const output = await proposeDraft(adapter, context);
    return result(
      await store.finish({
        ownerId: actor.id,
        executionId: reservation.executionId,
        output,
      }),
    );
  } catch {
    console.warn(
      JSON.stringify({
        action: "draft.unavailable",
        requestId,
        code: "UNAVAILABLE",
      }),
    );
    return fail("UNAVAILABLE");
  }
}
