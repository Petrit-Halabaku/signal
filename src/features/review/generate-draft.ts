import { logConflict } from "../log-conflict";
import { createHash, randomUUID } from "node:crypto";
import type { ZodSafeParseResult } from "zod";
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
  draftIdentity,
  draftPolicyVersion,
  draftRequest,
  promptVersionFor,
  regenerateRequest,
  reviewContext,
  validateDraft,
  type Draft,
  type DraftAdapter,
  type DraftContext,
  type DraftIdentity,
  type DraftReference,
  type DraftRequest,
  type ReviewTarget,
  type ValidatedDraft,
} from "../../domain/draft";

export const draftFailures = [
  "INVALID_INPUT",
  "AI_DISABLED",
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
    identity: DraftIdentity;
    parent?: DraftReference;
  }): Promise<{ executionId: string } | DraftReceipt>;
  finish(input: {
    ownerId: string;
    executionId: string;
    output: ValidatedDraft;
  }): Promise<DraftReceipt>;
};

type DraftDependencies = { store: DraftStore; adapter: DraftAdapter | null };
type PreparedDraft = {
  request: DraftRequest;
  context: DraftContext;
  parent?: DraftReference;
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
  identity: DraftIdentity,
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
      Promise.resolve().then(() => adapter.propose(context, controller.signal)),
    ]);
    // The identity is the configured one, whatever the output says.
    return validateDraft(context, { ...identity, output });
  } catch {
    return { code: "AI_FAILED" };
  } finally {
    clearTimeout(timer);
  }
}

async function requestDraft<Input>(
  actor: { id: string } | null,
  parsed: ZodSafeParseResult<Input>,
  prepare: (
    ownerId: string,
    input: Input,
  ) => Promise<PreparedDraft | DraftRejection>,
  { store, adapter }: DraftDependencies,
): Promise<Result<Draft>> {
  const requestId = randomUUID();
  const fail = (code: ErrorCode, details?: DraftRejection): Result<Draft> => {
    logConflict("draft", code, details?.requestId ?? requestId);
    return {
      ok: false,
      error: {
        code,
        message: draftMessages[code] ?? issueMessages[code],
        requestId: details?.requestId ?? requestId,
        retryAfterSeconds: details?.retryAfterSeconds,
      },
    };
  };
  const result = (receipt: DraftReceipt): Result<Draft> =>
    "code" in receipt
      ? fail(receipt.code, receipt)
      : { ok: true, data: receipt.draft };

  if (!actor) return fail("UNAUTHENTICATED");
  if (!parsed.success) return fail("INVALID_INPUT");
  // Fail closed before any read, reservation or call when generation is
  // disabled or the adapter's configured identity is not recognized.
  const identity = draftIdentity.safeParse(adapter?.identity);
  if (!adapter || !identity.success) return fail("AI_DISABLED");

  try {
    const prepared = await prepare(actor.id, parsed.data);
    if ("code" in prepared) return result(prepared);
    const { request, context, parent } = prepared;
    // The configured engine and model, with the prompt for this post's
    // kind (D-47).
    const used: DraftIdentity = {
      ...identity.data,
      promptVersion: promptVersionFor(context),
    };

    const inputHash = createHash("sha256")
      .update(
        JSON.stringify([
          request.runId,
          request.conversationId,
          request.sourceVersion,
          request.assessmentId,
          policyVersion,
          // Fixture hashes keep their pre-L6 composition. Model IDs cannot
          // reuse the fixture namespace, so engines never share a hash.
          used.modelId,
          used.promptVersion,
          draftPolicyVersion,
          ...(parent ? [parent.draftId, parent.expectedRevision] : []),
        ]),
      )
      .digest("hex");
    const reservation = await store.reserve({
      ownerId: actor.id,
      request,
      requestId,
      inputHash,
      identity: used,
      ...(parent && { parent }),
    });
    if (!("executionId" in reservation)) return result(reservation);

    const output = await proposeDraft(adapter, used, context);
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

export function generateDraft(
  actor: { id: string } | null,
  input: unknown,
  deps: DraftDependencies,
) {
  return requestDraft(
    actor,
    draftRequest.safeParse(input),
    async (ownerId, request) => {
      const subject = await deps.store.getSubject(ownerId, request);
      if (!subject) return { code: "NOT_FOUND" };
      if (
        subject.source.sourceVersion !== request.sourceVersion ||
        !subject.source.text
      )
        return { code: "STALE_SOURCE" };
      const { current } = subject;
      if (current?.eligibility !== "eligible") return { code: "INELIGIBLE" };
      if (current.id !== request.assessmentId) return { code: "STALE_SOURCE" };
      const context = verifiedDraftContext(subject.source, current);
      return context ? { request, context } : { code: "INVALID_OUTPUT" };
    },
    deps,
  );
}

export function regenerateDraft(
  actor: { id: string } | null,
  input: unknown,
  deps: DraftDependencies & {
    store: {
      getTarget(ownerId: string, draftId: string): Promise<ReviewTarget | null>;
    };
  },
) {
  return requestDraft(
    actor,
    regenerateRequest.safeParse(input),
    async (ownerId, request) => {
      const target = await deps.store.getTarget(ownerId, request.draftId);
      if (!target) return { code: "NOT_FOUND" };
      const checked = reviewContext(target, request);
      if ("code" in checked) return checked;
      return {
        request: {
          runId: request.runId,
          operationKey: request.operationKey,
          conversationId: target.draft.conversationId,
          sourceVersion: target.draft.sourceVersion,
          assessmentId: target.draft.assessmentId,
        },
        context: checked.context,
        parent: {
          draftId: request.draftId,
          expectedRevision: request.expectedRevision,
        },
      };
    },
    deps,
  );
}
