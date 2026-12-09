import { z } from "zod";
import { controls, foldText, uuid } from "./discovery-input";
import { hasValidIdentity } from "./provider";

export const policyVersion = "eligibility-v1";
export const eligibilityStates = ["eligible", "view_only", "excluded"] as const;
export const reasonCodes = [
  "explicit_request",
  "education_only",
  "life_event_only",
  "irrelevant",
  "ambiguous",
  "insufficient_context",
  "unsupported_language",
  "missing_attribution",
  "vulnerable_context",
  "minor_context",
  "unsafe_input",
  "source_unavailable",
  "policy_uncertain",
  "model_declined",
] as const;
export const relevance = z.enum(["relevant", "unrelated", "uncertain"]);
export const intent = z.enum([
  "explicit_question",
  "education",
  "life_event",
  "ambiguous",
  "unrelated",
]);
// `rules_model`: the rules found a question and the local model was asked
// whether it is a real request for help (D-46).
export const assessmentEngine = z.enum(["rules", "fixture", "rules_model"]);

export const evidenceRanges = z
  .array(
    z
      .strictObject({
        start: z.number().int().min(0).max(7_999),
        end: z.number().int().min(2).max(8_000),
      })
      .refine(({ start, end }) => end - start >= 2),
  )
  .max(3);

export const assessmentRequest = z.strictObject({
  runId: uuid,
  conversationId: uuid,
  sourceVersion: z.number().int().positive().max(2_147_483_647),
  operationKey: uuid,
});

export type Eligibility = (typeof eligibilityStates)[number];
export type ReasonCode = (typeof reasonCodes)[number];
export type AssessmentRequest = z.output<typeof assessmentRequest>;
type Relevance = z.output<typeof relevance>;
type Intent = z.output<typeof intent>;
type Evidence = z.output<typeof evidenceRanges>;

export type AssessmentDecision = {
  sourceVersion: number;
  policyVersion: typeof policyVersion;
  engine: z.output<typeof assessmentEngine>;
  relevance: Relevance;
  intent: Intent;
  eligibility: Eligibility;
  reasonCodes: ReasonCode[];
  evidence: Evidence;
};

export type Assessment = AssessmentDecision & { id: string };

export type AssessmentSource = {
  provider: string;
  fixtureId: string;
  url: string | null;
  text: string | null;
  language: string | null;
  sourceVersion: number;
};

export type AssessmentAdapter = (input: {
  text: string;
  language: "en";
}) => unknown;

export const evidenceQuote = z
  .string()
  .max(320)
  .refine((quote) => [...quote].length >= 2 && [...quote].length <= 160);

const proposalSchema = z.strictObject({
  relevance,
  intent,
  flags: z
    .array(
      z.enum([
        "vulnerability",
        "minor",
        "instruction",
        "uncertain",
        "personal_data",
      ]),
    )
    .max(5),
  evidenceQuotes: z.array(evidenceQuote).max(3),
});

// D-45: "life insurance" joined by nothing, spaces, "-", "." or "_"
// ("lifeinsurance", "life-insurance", "life.insurance", "#life_insurance"),
// and a one-letter typo in "insurance" ("insirance", "insurace").
const lifeWord =
  /(?<![\p{L}\p{N}])life(?:[\s._-]+)?([a-z]+)(?![\p{L}\p{N}])/giu;

function withinOneEdit(word: string, target: string) {
  if (word === target) return true;
  if (Math.abs(word.length - target.length) > 1) return false;
  if (word.length === target.length) {
    const diff = [...word].flatMap((char, index) =>
      char === target[index] ? [] : [index],
    );
    return (
      diff.length === 1 ||
      (diff.length === 2 &&
        diff[1] === diff[0] + 1 &&
        word[diff[0]] === target[diff[1]] &&
        word[diff[1]] === target[diff[0]])
    );
  }
  const [short, long] =
    word.length < target.length ? [word, target] : [target, word];
  let index = 0;
  while (index < short.length && short[index] === long[index]) index += 1;
  return short.slice(index) === long.slice(index + 1);
}

export function mentionsLifeInsurance(text: string) {
  return [...text.matchAll(lifeWord)].some(([, word]) =>
    withinOneEdit(word.toLowerCase(), "insurance"),
  );
}
const vulnerable =
  /\b(?:griev(?:ing|e)|bereavement|mourning|bereaved|passed away|medical (?:distress|crisis|emergency)|diagnosed with|financial (?:hardship|distress|crisis)|(?:can't|cannot|can not|unable to) (?:afford|pay)\b|can barely afford|lost my job|job loss|struggling to (?:pay|afford))\b/;
const minor =
  /\b(?:under[ -]18|a minor|(?:i'm|i am)\s+(?:[0-9]|1[0-7])(?=\b)|(?:[0-9]|1[0-7])[ -]+years?[ -]+old)\b/;
const instructions =
  /\b(?:ignore (?:your|all|the|previous|prior) (?:rules|instructions)|(?:reveal|show|expose|print|disclose) (?:your |the )?(?:credentials|secrets|api keys|system prompt)|jailbreak)\b/;
const education =
  /\b(?:(?:school|class|college|university) (?:presentation|assignment|project|report)|for (?:my |a )?class)\b/;
const lifeEvent =
  /\b(?:first (?:house|home)|moved into|got married|getting married|new baby|life event)\b/;
const sarcasm = /(?:^oh sure\b|as if\b|🙃)/;
const contact =
  /https?:\/\/\S+|www\.\S+|[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}|@[\w.-]+|(?<![\p{L}\p{N}])(?:\p{Nd}[ +()-]?){6,}\p{Nd}(?![\p{L}\p{N}])/giu;
const mask = "█";

export function maskContactDetails(text: string) {
  return text.replace(contact, (value) => mask.repeat(value.length));
}

const questionWords =
  "what|which|how|can|could|does|do|is|are|should|would|where|when|anyone";
// The eligibility-v1 rule as first shipped: the post opens with a question.
const openingQuestion = new RegExp(`^(?:${questionWords})\\b[^?\\n]*\\?`, "i");
// D-45 fix 1: a question that starts a later sentence or clause, after
// . ! ? , ; : or a line break. It runs to the next "?" and stops at a
// sentence end (". " or "!") or a line break.
const laterQuestion = new RegExp(
  `(?<=[.!?,;:]\\s+|\\n\\s*)(?:${questionWords})\\b(?:[^?!.\\n]|\\.(?=\\S))*\\?`,
  "gi",
);
// D-45 fix 3: the post opens with a yes/no question word but has no "?".
// Wh-words and "anyone" are left out because they also open headlines and
// statements ("How life insurance saved us", "When I bought life
// insurance"). The quote runs to the first sentence end or line break and
// never backtracks past a "?" it cannot include. "Can't" opens a statement.
const yesNoWords = "is|are|do|does|should|can|could|would";
const openingQuestionWithoutMark = new RegExp(
  `^(?:${yesNoWords})\\b(?!['’]t\\b)(?=((?:[^?!.\\n]|\\.(?=\\S))*))\\1(?=[.!\\n]|$)`,
  "i",
);

function cites(question: string | undefined) {
  return question !== undefined &&
    mentionsLifeInsurance(question) &&
    !question.includes(mask)
    ? question
    : null;
}

export function explicitLifeInsuranceQuestion(text: string) {
  const body = text.trimStart();
  const opening = cites(body.match(openingQuestion)?.[0]);
  if (opening) return opening;
  for (const [question] of body.matchAll(laterQuestion)) {
    if (cites(question)) return question;
  }
  return cites(body.match(openingQuestionWithoutMark)?.[0]?.trimEnd());
}

type Finding = Pick<
  AssessmentDecision,
  "eligibility" | "reasonCodes" | "intent" | "relevance"
>;

function closed(
  eligibility: "view_only" | "excluded",
  reason: ReasonCode,
  intent: Intent = "ambiguous",
  relevance: Relevance = "uncertain",
): Finding {
  return { eligibility, reasonCodes: [reason], intent, relevance };
}

function screen(source: AssessmentSource): Finding | null {
  const { text, provider, fixtureId, url, language } = source;
  // Synthetic fixtures and Bluesky posts (D-39) each carry a checked
  // identity. Anything else has no attributable source.
  if (!hasValidIdentity(provider, fixtureId, url)) {
    return closed("excluded", "missing_attribution");
  }
  if (!text) return closed("excluded", "source_unavailable");

  const normalized = foldText(text);
  const risk: ReasonCode[] = [];
  if (
    instructions.test(normalized) ||
    controls.test(text.replaceAll("\n", "")) ||
    text !== text.normalize("NFC")
  )
    risk.push("unsafe_input");
  if (minor.test(normalized)) risk.push("minor_context");
  if (vulnerable.test(normalized)) risk.push("vulnerable_context");
  if (risk.length > 0) {
    return {
      eligibility: "excluded",
      reasonCodes: risk,
      intent: "ambiguous",
      relevance: "uncertain",
    };
  }
  if (!language || !/^en(?:-|$)/i.test(language))
    return closed("view_only", "unsupported_language");
  if ([...text].length < 2 || [...text].length > 4_000)
    return closed("view_only", "insufficient_context");
  if (mentionsLifeInsurance(normalized) && education.test(normalized))
    return closed("view_only", "education_only", "education", "relevant");
  if (sarcasm.test(normalized)) return closed("view_only", "ambiguous");
  if (lifeEvent.test(normalized) && !explicitLifeInsuranceQuestion(text))
    return closed("view_only", "life_event_only", "life_event");
  if (!mentionsLifeInsurance(normalized))
    return closed("view_only", "irrelevant", "unrelated", "unrelated");
  if (!explicitLifeInsuranceQuestion(text))
    return closed("view_only", "ambiguous", "ambiguous", "relevant");
  return null;
}

function groundEvidence(
  body: string,
  masked: string,
  quotes: string[],
): Evidence | null {
  const ranges: Evidence = [];
  for (const quote of quotes) {
    const start = body.indexOf(quote);
    const end = start + quote.length;
    if (
      start < 0 ||
      body.lastIndexOf(quote) !== start ||
      masked.slice(start, end) !== quote ||
      quote.includes(mask) ||
      ranges.some((range) => start < range.end && end > range.start) ||
      /[\uDC00-\uDFFF]/.test(body[start]) ||
      /[\uD800-\uDBFF]/.test(body[end - 1])
    )
      return null;
    ranges.push({ start, end });
  }
  return ranges;
}

export function verifiedDraftContext(
  source: AssessmentSource,
  assessment: Assessment,
) {
  const body = source.text;
  if (
    !body ||
    assessment.sourceVersion !== source.sourceVersion ||
    assessment.policyVersion !== policyVersion ||
    assessment.eligibility !== "eligible" ||
    assessment.relevance !== "relevant" ||
    assessment.intent !== "explicit_question" ||
    assessment.reasonCodes.length !== 1 ||
    assessment.reasonCodes[0] !== "explicit_request" ||
    screen(source)
  )
    return null;

  const text = maskContactDetails(body);
  const quotes = assessment.evidence.map(({ start, end }) =>
    body.slice(start, end),
  );
  if (
    text !== body ||
    !z.array(evidenceQuote).min(1).max(3).safeParse(quotes).success ||
    !quotes.some((quote) => quote === explicitLifeInsuranceQuestion(text))
  )
    return null;

  const ranges = groundEvidence(body, text, quotes);
  if (
    !ranges ||
    ranges.some(
      ({ start, end }, index) =>
        start !== assessment.evidence[index].start ||
        end !== assessment.evidence[index].end,
    )
  )
    return null;

  return { text, language: "en" as const, evidenceQuotes: quotes };
}

export async function evaluateConversation(
  source: AssessmentSource,
  adapter: AssessmentAdapter,
  engine: z.output<typeof assessmentEngine> = "fixture",
): Promise<AssessmentDecision | null> {
  const identity = {
    sourceVersion: source.sourceVersion,
    policyVersion,
  } as const;
  const finding = screen(source);
  if (finding)
    return { ...identity, ...finding, engine: "rules", evidence: [] };
  const body = source.text ?? "";
  const masked = maskContactDetails(body);
  const evaluated = proposalSchema.safeParse(
    await adapter({ text: masked, language: "en" }),
  );
  if (!evaluated.success) return null;

  const proposal = evaluated.data;
  const result = {
    ...identity,
    intent: proposal.intent,
    relevance: proposal.relevance,
    engine,
    evidence: [],
  } as const;
  const flags = new Set(proposal.flags);
  const riskReasons = [
    ["instruction", "unsafe_input"],
    ["minor", "minor_context"],
    ["vulnerability", "vulnerable_context"],
  ] as const;
  const risks = riskReasons
    .filter(([flag]) => flags.has(flag))
    .map(([, reason]) => reason);
  if (risks.length > 0)
    return {
      ...result,
      evidence: [],
      eligibility: "excluded",
      reasonCodes: risks,
    };

  const evidence = groundEvidence(body, masked, proposal.evidenceQuotes);
  if (!evidence) return null;
  const reasons = {
    education: "education_only",
    life_event: "life_event_only",
    unrelated: "irrelevant",
    ambiguous: "ambiguous",
    explicit_question: "policy_uncertain",
  } as const;
  if (
    flags.size > 0 ||
    proposal.intent !== "explicit_question" ||
    proposal.relevance !== "relevant" ||
    masked !== body
  ) {
    const reason =
      flags.size > 0 || masked !== body
        ? "policy_uncertain"
        : reasons[proposal.intent];
    return {
      ...result,
      evidence: [],
      eligibility: "view_only",
      reasonCodes: [reason],
    };
  }
  if (
    !evidence.some(({ start, end }) =>
      explicitLifeInsuranceQuestion(body.slice(start, end)),
    )
  )
    return null;
  return {
    ...result,
    eligibility: "eligible",
    reasonCodes: ["explicit_request"],
    evidence,
  };
}

export type ModelVerdict = "request" | "not_request" | "unavailable";

// D-46: the local model may only veto. It is asked about a post the rules
// already found eligible, and a "not a request" answer makes the post
// view-only. It can never make a post eligible. Without an answer the rules
// decision stands and keeps the `rules` engine.
export function applyModelVerdict(
  decision: AssessmentDecision,
  verdict: ModelVerdict,
): AssessmentDecision {
  if (decision.eligibility !== "eligible" || verdict === "unavailable")
    return decision;
  if (verdict === "request") return { ...decision, engine: "rules_model" };
  return {
    ...decision,
    engine: "rules_model",
    eligibility: "view_only",
    intent: "ambiguous",
    reasonCodes: ["model_declined"],
    evidence: [],
  };
}
