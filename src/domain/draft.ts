import { z } from "zod";
import {
  assessmentRequest,
  evidenceQuote,
  maskContactDetails,
  verifiedDraftContext,
  type Assessment,
  type AssessmentSource,
} from "./assessment";
import { controls, foldText, uuid } from "./discovery-input";
import { draftPolicyFindings } from "./draft-policy";

// `draft-v1` answers a life-insurance question. `opener-v1` (D-47) opens a
// conversation about a life event and never mentions insurance. The prompt
// follows the eligible kind of the post, so question drafts are unchanged.
export const draftPromptVersion = "draft-v1";
export const openerPromptVersion = "opener-v1";
export const draftPromptVersions = [
  draftPromptVersion,
  openerPromptVersion,
] as const;
export const draftPolicyVersion = "draft-policy-v2";
// A revision keeps the policy version that validated it when it was saved.
export const draftPolicyVersions = [
  "draft-policy-v1",
  draftPolicyVersion,
] as const;
export const fixtureDraftModel = "fixture-draft-v1";
export const draftEngines = ["fixture", "model"] as const;

// Trusted identity of the adapter that produced a draft. It comes from server
// configuration, never from generated output. The fixture engine has exactly
// one identity. A model ID is shape-checked here, and it must not reuse the
// fixture namespace. Approval of a model for use is a separate gate.
export const draftIdentity = z.discriminatedUnion("engine", [
  z.strictObject({
    engine: z.literal("fixture"),
    modelId: z.literal(fixtureDraftModel),
    promptVersion: z.enum(draftPromptVersions),
  }),
  z.strictObject({
    engine: z.literal("model"),
    modelId: z.string().regex(/^(?!fixture)[a-z0-9][a-z0-9._:-]{0,63}$/),
    promptVersion: z.enum(draftPromptVersions),
  }),
]);
export type DraftIdentity = z.output<typeof draftIdentity>;
export const fixtureDraftIdentity: DraftIdentity = Object.freeze({
  engine: "fixture",
  modelId: fixtureDraftModel,
  promptVersion: draftPromptVersion,
});

export const draftRequest = assessmentRequest.extend({ assessmentId: uuid });
export type DraftRequest = z.output<typeof draftRequest>;

const draftVersion = z.strictObject({
  draftId: uuid,
  expectedRevision: z.number().int().positive().max(2_147_483_647),
  operationKey: uuid,
});

export const regenerateRequest = draftVersion.extend({ runId: uuid });
export const reviewReasons = [
  "inaccurate",
  "unsafe",
  "irrelevant",
  "other",
] as const;
export const reviewOutcomes = ["approved", "rejected"] as const;
export const draftStates = [
  "pending",
  "superseded",
  "withdrawn",
  ...reviewOutcomes,
] as const;
export const draftOrigins = [
  "generated",
  "regenerated",
  "operator_edit",
] as const;

export const reviewRequest = z.discriminatedUnion("action", [
  draftVersion.extend({
    action: z.literal("edit"),
    text: z.string().max(2_400),
  }),
  draftVersion.extend({
    action: z.literal("approve"),
    reviewAttested: z.literal(true),
  }),
  draftVersion.extend({
    action: z.literal("reject"),
    reason: z.enum(reviewReasons),
  }),
]);

export type ReviewRequest = z.output<typeof reviewRequest>;
export type DraftReference = Pick<
  ReviewRequest,
  "draftId" | "expectedRevision"
>;
export type ReviewDecision = {
  id: string;
  draftId: string;
  outcome: (typeof reviewOutcomes)[number];
  reason: (typeof reviewReasons)[number] | null;
  decidedAt: string;
};

export type Draft = {
  id: string;
  conversationId: string;
  assessmentId: string;
  sourceVersion: number;
  revision: number;
  state: (typeof draftStates)[number];
  text: string | null;
  origin: (typeof draftOrigins)[number];
  parentId: string | null;
  validationVersion: (typeof draftPolicyVersions)[number];
  // Trusted engine of a generated or regenerated revision. Operator edits have none.
  engine: (typeof draftEngines)[number] | null;
  // Positions, in the assessment's evidence list, of the quotes a generated or
  // regenerated revision cited, in citation order. Operator edits have none.
  // Null on revisions saved before references were recorded.
  evidenceRefs: number[] | null;
  updatedAt: string;
};

// One to three unique positions in an assessment's evidence list, which holds
// at most three ranges. The references hold no source text.
export const evidenceRefs = z
  .array(z.number().int().min(0).max(2))
  .min(1)
  .max(3)
  .refine((refs) => new Set(refs).size === refs.length);

export type ReviewTarget = {
  draft: Draft;
  source: AssessmentSource | null;
  assessment: Assessment | null;
};

export type DraftContext = NonNullable<ReturnType<typeof verifiedDraftContext>>;

// The prompt a context is drafted with. An adapter's configured identity
// names its engine and model; the workflow records this prompt with it.
export function promptVersionFor(context: Pick<DraftContext, "kind">) {
  return context.kind === "life_event"
    ? openerPromptVersion
    : draftPromptVersion;
}

// D-47: a generated opener for a life event never raises insurance, money,
// illness or death. The author did not ask, and the reviewer decides whether
// and how the topic comes up later. Operator edits are judged on the shared
// policy alone.
const insuranceTopic =
  /\b(?:insur\w*|assur\w*|polic(?:y|ies)|premiums?|coverage|covered|beneficiar\w*|underwrit\w*|quotes?|financ\w*|money|savings?|protect\w*|risks?|death|die|dying|illness)\b/;

export function allowsOpenerText(text: string) {
  return !insuranceTopic.test(foldText(text));
}
export type DraftAdapter = {
  readonly identity: DraftIdentity;
  propose(context: DraftContext, signal: AbortSignal): unknown;
};
// What an adapter attempt produced: its raw output and the configured identity
// of the adapter that produced it. No token usage is recorded: no attempt has
// a cost, and no real model runs in this build.
export type DraftAttempt = DraftIdentity & { output: unknown };

const draftText = z
  .string()
  .max(1_200)
  .refine((text) => {
    const length = [...text].length;
    return (
      length >= 40 && length <= 600 && text === text.trim().normalize("NFC")
    );
  });

const draftOutput = z.discriminatedUnion("status", [
  z.strictObject({
    status: z.literal("draft"),
    text: draftText,
    evidenceQuotes: z.array(evidenceQuote).min(1).max(3),
    abstainReason: z.null(),
  }),
  z.strictObject({
    status: z.literal("abstain"),
    text: z.null(),
    evidenceQuotes: z.tuple([]),
    abstainReason: z.enum(["insufficient_context", "unsafe", "uncertain"]),
  }),
]);

const prohibited =
  /[<>\p{Sc}]|\b(?:guarantee\w*|pre[- ]?approved|eligible for coverage|you (?:will )?qualify|buy now|sign up|act now|you should buy|contact (?:me|us)|message (?:me|us)|call (?:me|us)|reach out|dm (?:me|us))\b/iu;
const links = /\b(?:https?|ftp|mailto|tel):|\b(?:[a-z0-9-]+\.)+[a-z]{2,}\b/i;
const details =
  /\b(?:send|share|provide|give|leave|text|email)\b[^.!?\n]{0,45}\b(?:phone number|email address|contact details|full name|social security number|mailing address)\b|\b\d+(?:[.,]\d+)?\s*(?:usd|dollars?|euros?|pounds?)\b/iu;

// D-47: a generated life-event opener may congratulate the author on the
// child they announced ("your first baby"). Only this phrase is exempt from
// the `personal_context` rule, and only for generated openers; every other
// rule still applies, and operator edits get no exemption.
const announcedChild =
  /\byour\s+(?:(?:new|first|little|baby|newborn)\s+)?(?:baby|son|daughter|twins|little one|newborn)\b/giu;

// Applies the current policy: every `draft-policy-v1` check plus the
// `draft-policy-v2` rules. Generation, regeneration, operator edits and approval
// of the exact saved revision all call this function on the server.
export function allowsDraftText(text: string, opener = false) {
  const policyCopy = opener
    ? text.replace(announcedChild, "the new arrival")
    : text;
  return (
    draftText.safeParse(text).success &&
    !controls.test(text.replaceAll("\n", "")) &&
    text.split("\n").length <= 3 &&
    maskContactDetails(text) === text &&
    !links.test(text) &&
    !prohibited.test(foldText(text)) &&
    !details.test(text) &&
    draftPolicyFindings(policyCopy).length === 0
  );
}

const fixtureReplies = new Map([
  [
    "What questions should I ask when comparing term and whole life insurance?",
    "When comparing term and whole life insurance, you could ask how long each policy is designed to last and which features differ. Is the length of coverage the main difference you want to understand?",
  ],
  [
    "What does the ‘term’ in term life insurance mean?",
    "In term life insurance, the term is the period the policy is designed to cover. Are you asking how the term is chosen or what happens when that period ends?",
  ],
  [
    "How do I compare the length of a term life insurance policy?",
    "When comparing term lengths, you could ask how long each policy is designed to cover and what happens when that period ends. Are you comparing specific term lengths?",
  ],
]);

// D-47: replies to the labelled synthetic life events.
const fixtureOpeners = new Map([
  [
    "Moved into our first house this weekend.",
    "Congratulations on the move! Settling into a first home is a big milestone. What has been the best part of the first weekend there?",
  ],
  [
    "We just welcomed our first baby last week.",
    "Congratulations on the new arrival! The first weeks are such a whirlwind. How are things going so far?",
  ],
  [
    "Just launched my own bakery after years of planning!",
    "Congratulations on the launch! Opening the doors after so much planning is a huge step. What are you most looking forward to now?",
  ],
]);

export const fixtureDraftReply = (quote: string) =>
  fixtureReplies.get(quote) ?? fixtureOpeners.get(quote);

function matchesFixtureReply(text: string, evidenceQuotes: string[]) {
  return evidenceQuotes.some((quote) => fixtureDraftReply(quote) === text);
}

// The verified quotes a saved revision cited, resolved against the current
// evidence of its own source version. Null when any reference fails to resolve.
function citedEvidence(refs: unknown, context: DraftContext) {
  const parsed = evidenceRefs.safeParse(refs);
  if (
    !parsed.success ||
    parsed.data.some((ref) => ref >= context.evidenceQuotes.length)
  )
    return null;
  return parsed.data.map((ref) => context.evidenceQuotes[ref]);
}

// Approval follows how the saved revision was produced. Every origin needs
// the current policy and verified source evidence. A model revision must
// carry references that resolve to the verified evidence of its source
// version. Fixture output must still be an exact fixture reply to the evidence
// it cited; a fixture revision saved before references keeps the earlier
// rule. Operator edits are judged on the policy alone, whatever engine
// produced their parent. Unknown provenance fails closed.
export function canApproveWording(draft: Draft, context: DraftContext) {
  if (
    draft.text === null ||
    !allowsDraftText(
      draft.text,
      context.kind === "life_event" && draft.origin !== "operator_edit",
    ) ||
    context.evidenceQuotes.length === 0
  )
    return false;
  if (draft.origin === "operator_edit")
    return draft.engine === null && draft.evidenceRefs === null;
  if (context.kind === "life_event" && !allowsOpenerText(draft.text))
    return false;
  if (draft.engine === "fixture") {
    if (draft.evidenceRefs === null)
      return matchesFixtureReply(draft.text, context.evidenceQuotes);
    const cited = citedEvidence(draft.evidenceRefs, context);
    return cited !== null && matchesFixtureReply(draft.text, cited);
  }
  return (
    draft.engine === "model" &&
    citedEvidence(draft.evidenceRefs, context) !== null
  );
}

export function reviewContext(
  target: ReviewTarget,
  request: DraftReference,
):
  | { context: DraftContext }
  | { code: "CONFLICT" | "STALE_SOURCE" | "INELIGIBLE" } {
  const { draft, source, assessment } = target;
  if (
    draft.id !== request.draftId ||
    draft.revision !== request.expectedRevision
  )
    return { code: "CONFLICT" };
  if (
    !draft.text ||
    !source?.text ||
    source.sourceVersion !== draft.sourceVersion
  )
    return { code: "STALE_SOURCE" };
  if (!assessment || assessment.id !== draft.assessmentId)
    return { code: "INELIGIBLE" };
  const context = verifiedDraftContext(source, assessment);
  return context ? { context } : { code: "INELIGIBLE" };
}

export type ValidatedDraft =
  | { text: string; evidenceRefs: number[] }
  | { code: "INVALID_OUTPUT" | "UNSAFE_DRAFT" | "AI_FAILED" };

// Shared validation for every engine: strict structure, draft or abstain,
// one to three unique quotes that exactly match verified source evidence, and
// the current policy. Only fixture output must also equal a fixture reply.
// A valid result names the cited evidence by position, never by its text.
export function validateDraft(
  context: DraftContext,
  { output, ...identity }: DraftAttempt,
): ValidatedDraft {
  const trusted = draftIdentity.safeParse(identity);
  if (!trusted.success) return { code: "INVALID_OUTPUT" };
  const parsed = draftOutput.safeParse(output);
  if (!parsed.success) return { code: "INVALID_OUTPUT" };
  const { text, evidenceQuotes } = parsed.data;
  if (text === null) return { code: "AI_FAILED" };
  if (
    new Set(evidenceQuotes).size !== evidenceQuotes.length ||
    evidenceQuotes.some((quote) => !context.evidenceQuotes.includes(quote))
  )
    return { code: "INVALID_OUTPUT" };

  if (
    !allowsDraftText(text, context.kind === "life_event") ||
    (context.kind === "life_event" && !allowsOpenerText(text)) ||
    (trusted.data.engine === "fixture" &&
      !matchesFixtureReply(text, evidenceQuotes))
  )
    return { code: "UNSAFE_DRAFT" };

  return {
    text,
    evidenceRefs: evidenceQuotes.map((quote) =>
      context.evidenceQuotes.indexOf(quote),
    ),
  };
}
