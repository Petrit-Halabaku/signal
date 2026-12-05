import { z } from "zod";
import {
  assessmentRequest,
  evidenceQuote,
  maskContactDetails,
  type verifiedDraftContext,
} from "./assessment";
import { controls, foldText, uuid } from "./discovery-input";

export const draftPromptVersion = "draft-v1";
export const draftPolicyVersion = "draft-policy-v1";
export const fixtureDraftModel = "fixture-draft-v1";

export const draftRequest = assessmentRequest.extend({ assessmentId: uuid });
export type DraftRequest = z.output<typeof draftRequest>;

export type Draft = {
  id: string;
  conversationId: string;
  assessmentId: string;
  sourceVersion: number;
  revision: number;
  state: "pending";
  text: string;
  origin: "generated";
  validationVersion: typeof draftPolicyVersion;
  updatedAt: string;
};

export type DraftContext = NonNullable<ReturnType<typeof verifiedDraftContext>>;
export type DraftAdapter = (
  context: DraftContext,
  signal: AbortSignal,
) => unknown;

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
  /[<>\p{Sc}]|\b(?:guarantee\w*|pre[- ]?approved|eligible for coverage|buy now|sign up|act now|contact (?:me|us)|message (?:me|us)|call (?:me|us)|reach out|dm (?:me|us))\b/iu;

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

export const fixtureDraftReply = (quote: string) => fixtureReplies.get(quote);

export type ValidatedDraft =
  { text: string } | { code: "INVALID_OUTPUT" | "UNSAFE_DRAFT" | "AI_FAILED" };

export function validateFixtureDraft(
  context: DraftContext,
  output: unknown,
): ValidatedDraft {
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
    controls.test(text.replaceAll("\n", "")) ||
    text.split("\n").length > 3 ||
    maskContactDetails(text) !== text ||
    prohibited.test(foldText(text)) ||
    !evidenceQuotes.some((quote) => fixtureDraftReply(quote) === text)
  )
    return { code: "UNSAFE_DRAFT" };

  return { text };
}
