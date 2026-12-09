import { logConflict } from "../log-conflict";
import { createHash, randomUUID } from "node:crypto";
import {
  applyModelVerdict,
  assessmentRequest,
  evaluateConversation,
  policyVersion,
  type Assessment,
  type AssessmentAdapter,
  type AssessmentDecision,
  type AssessmentRequest,
  type AssessmentSource,
  type DraftKind,
} from "../../domain/assessment";
import {
  issueMessages,
  type ErrorCode,
  type Result,
} from "../../domain/discovery";

export const assessmentFailures = [
  "INVALID_INPUT",
  "NOT_FOUND",
  "STALE_SOURCE",
  "CONFLICT",
  "INVALID_OUTPUT",
] as const;

type Subject = { source: AssessmentSource; current: Assessment | null };
type AssessmentWrite = {
  ownerId: string;
  request: AssessmentRequest;
  requestId: string;
  inputHash: string;
  decision: AssessmentDecision;
};

export type AssessmentStore = {
  getSubject(
    ownerId: string,
    request: AssessmentRequest,
  ): Promise<Subject | null>;
  record(
    input: AssessmentWrite,
  ): Promise<
    { assessment: Assessment } | { code: (typeof assessmentFailures)[number] }
  >;
};

export async function assessConversation(
  actor: { id: string } | null,
  input: unknown,
  {
    store,
    adapter,
    liveAdapter,
    liveReview,
  }: {
    store: AssessmentStore;
    adapter: AssessmentAdapter;
    // Rule-based assessment for live posts, passed only while a live source
    // is switched on (D-39). Without it a live post is refused.
    liveAdapter?: AssessmentAdapter;
    // The local model's veto on a live post the rules found eligible (D-46),
    // passed only in model mode.
    liveReview?: (input: {
      text: string;
      kind: DraftKind;
      evidence: string;
    }) => Promise<"request" | "not_request" | "unavailable">;
  },
): Promise<Result<Assessment>> {
  const requestId = randomUUID();
  const fail = (code: ErrorCode): Result<Assessment> => {
    logConflict("assessment", code, requestId);
    return {
      ok: false,
      error: { code, requestId, message: issueMessages[code] },
    };
  };
  if (!actor) return fail("UNAUTHENTICATED");

  const parsed = assessmentRequest.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT");
  const request = parsed.data;

  try {
    const subject = await store.getSubject(actor.id, request);
    if (!subject) return fail("NOT_FOUND");
    const synthetic = subject.source.provider === "synthetic";
    if (!synthetic && !liveAdapter) return fail("PROVIDER_DISABLED");
    if (
      subject.source.sourceVersion !== request.sourceVersion ||
      subject.source.text === null
    )
      return fail("STALE_SOURCE");

    let decision =
      subject.current ??
      (synthetic
        ? await evaluateConversation(subject.source, adapter)
        : await evaluateConversation(subject.source, liveAdapter!, "rules"));
    if (!decision) return fail("INVALID_OUTPUT");
    if (
      !subject.current &&
      !synthetic &&
      liveReview &&
      decision.eligibility === "eligible"
    ) {
      const { start, end } = decision.evidence[0];
      decision = applyModelVerdict(
        decision,
        await liveReview({
          text: subject.source.text,
          kind:
            decision.reasonCodes[0] === "life_event_signal"
              ? "life_event"
              : "question",
          evidence: subject.source.text.slice(start, end),
        }),
      );
    }
    const inputHash = createHash("sha256")
      .update(
        JSON.stringify([
          request.runId,
          request.conversationId,
          request.sourceVersion,
          policyVersion,
        ]),
      )
      .digest("hex");
    const receipt = await store.record({
      ownerId: actor.id,
      request,
      requestId,
      inputHash,
      decision,
    });
    return "code" in receipt
      ? fail(receipt.code)
      : { ok: true, data: receipt.assessment };
  } catch {
    console.warn(
      JSON.stringify({
        action: "assessment.unavailable",
        requestId,
        code: "UNAVAILABLE",
      }),
    );
    return fail("UNAVAILABLE");
  }
}
