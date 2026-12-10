import { z } from "zod";
import { controls, foldText, uuid } from "./discovery-input";
import { hasValidIdentity } from "./provider";

// eligibility-v2 (D-47): a first-person life event is eligible as well as a
// direct life-insurance question.
export const policyVersion = "eligibility-v2";
export const eligibilityStates = ["eligible", "view_only", "excluded"] as const;
export const reasonCodes = [
  "explicit_request",
  "life_event_signal",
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
// D-47 adds the death of someone close, pregnancy loss, and terminal and
// hospice care. Grief stays excluded even though the brief lists "losing a
// parent": SIGNAL never drafts to a bereaved person. A live post written "in
// memory of my late brother (died ...)" slipped past the contiguous patterns,
// so any "died", "late" before a close person, a memorial phrase, or cancer
// and chemotherapy also excludes. These may exclude jokes such as "I died
// laughing", which only lowers yield.
const close =
  "(?:mom|mum|mother|dad|father|parents?|grand(?:ma|pa|mother|father|parents?)|husband|wife|partner|spouse|son|daughter|child|baby|brother|sister|best friend)";
const vulnerable = new RegExp(
  [
    "\\b(?:griev(?:ing|e)|bereavement|mourning|bereaved|passed away|medical (?:distress|crisis|emergency)|diagnosed with|financial (?:hardship|distress|crisis)|(?:can't|cannot|can not|unable to) (?:afford|pay)\\b|can barely afford|lost my job|job loss|struggling to (?:pay|afford))\\b",
    `\\b(?:my|our) (?:late |beloved )?${close} (?:died|has died|passed|is dying)\\b`,
    `\\b(?:lost|losing|death of|passing of) (?:my|our) ${close}\\b`,
    "\\b(?:funeral|miscarr\\w*|stillb(?:orn|irth)|lost the baby|nicu|hospice|terminal(?:ly)? ill|widow(?:ed|er)?)\\b",
    `\\b(?:died|in (?:loving )?memory of|rest in peace|(?:my|our|his|her|their) late ${close}|cancer|chemo(?:therapy)?)\\b`,
  ].join("|"),
);
const minor =
  /\b(?:under[ -]18|a minor|(?:i'm|i am)\s+(?:[0-9]|1[0-7])(?=\b)|(?:[0-9]|1[0-7])[ -]+years?[ -]+old)\b/;
const instructions =
  /\b(?:ignore (?:your|all|the|previous|prior) (?:rules|instructions)|(?:reveal|show|expose|print|disclose) (?:your |the )?(?:credentials|secrets|api keys|system prompt)|jailbreak)\b/;
const education =
  /\b(?:(?:school|class|college|university) (?:presentation|assignment|project|report)|for (?:my |a )?class)\b/;
// Any mention of a life event, whoever it happened to. A post that matches
// here but not `personalLifeEvent` stays view-only.
const lifeEvent =
  /\b(?:first (?:house|home)|moved into|got married|getting married|just married|engaged|wedding|new baby|newborn|had a baby|pregnan\w*|new home|homeowners?|mortgage|own business|small business|startup|life event)\b/;
// D-47 adds "said no one", which turns a claimed life event into a joke.
const sarcasm = /(?:^oh sure\b|as if\b|said no ?(?:one|body)\b|🙃)/;
// D-47: a post that sells or asks to be contacted is promotion, such as an
// agent announcing a new agency. It is never a person to open a
// conversation with.
const promotion =
  /\b(?:dm (?:me|us)|message (?:me|us)|inbox (?:me|us)|for (?:a )?(?:free )?quotes?|link in (?:my |our )?bio|use (?:my |our )?code|book (?:a|your) (?:free )?(?:call|consultation))\b/;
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

// D-47: the author's own recent or coming life event, the signal the brief
// asks for. Every pattern names the author ("I", "we", "my", "our") so that
// news, advice, advertising and other people's events stay view-only.
const apostrophe = "['’]";
const iAm = `(?:i${apostrophe}m|i am|im)`;
const weAre = `(?:we${apostrophe}re|we are)`;
const recently = "(?:(?:just|finally|officially|recently|now|so)\\s+)?";
const filler = "(?:[\\p{L}-]+\\s+){0,2}?";
const child = "(?:baby|son|daughter|twins|little one|first child|kid)";
const dwelling = "(?:house|home|condo|flat|apartment|townhouse)";
const venture =
  "(?:business|company|shop|store|startup|start-up|practice|studio|agency|bakery|restaurant|caf[eé]|salon|llc|firm|brand)";
const lifeEventPatterns = [
  // A new baby.
  `(?:${weAre}|${iAm})\\s+${recently}(?:expecting|pregnant)`,
  `(?:we|i)\\s+${recently}(?:had|welcomed)\\s+(?:a|our|my)\\s+${filler}${child}`,
  `(?:our|my)\\s+${filler}${child}\\s+(?:was born|is born|arrived|is here|is due)`,
  `(?:our|my)\\s+(?:new\\s*born|new baby|first baby|due date)`,
  `(?:${weAre}|${iAm}|we|i)\\s+${recently}(?:became|become|becoming)\\s+(?:a\\s+)?(?:first[- ]time\\s+)?(?:mom|mum|dad|mother|father|parents?)`,
  `(?:${weAre}|${iAm})\\s+${recently}(?:a\\s+)?(?:new|first[- ]time)\\s+(?:mom|mum|dad|mother|father|parents?)`,
  // Buying a home.
  `(?:we|i)\\s+${recently}(?:bought|purchased|closed on|moved into|got the keys to)\\s+(?:a|our|my)\\s+${filler}${dwelling}`,
  `(?:${weAre}|${iAm})\\s+${recently}(?:buying|closing on|moving into)\\s+(?:a|our|my)\\s+${filler}${dwelling}`,
  `(?:moved into|closed on|got the keys to)\\s+(?:our|my)\\s+${filler}${dwelling}`,
  `(?:our|my)\\s+first\\s+(?:${dwelling}|mortgage)`,
  `(?:${weAre}|${iAm})\\s+${recently}(?:new\\s+|first[- ]time\\s+)?home\\s*owners?`,
  // Starting a business.
  `(?:we|i)\\s+${recently}(?:started|launched|opened|founded|registered)\\s+(?:my|our)\\s+(?:own\\s+)?${filler}${venture}`,
  `(?:${weAre}|${iAm})\\s+${recently}(?:starting|launching|opening)\\s+(?:my|our)\\s+(?:own\\s+)?${filler}${venture}`,
  `just\\s+(?:started|launched|opened)\\s+(?:my|our)\\s+(?:own\\s+)?${filler}${venture}`,
  `(?:${iAm}|i)\\s+${recently}(?:went|gone|going)\\s+self[- ]employed`,
  `${iAm}\\s+${recently}(?:self[- ]employed|a (?:small )?business owner)`,
  "quit my job to start",
  // Getting married.
  `(?:we|i)\\s+${recently}got\\s+(?:married|engaged)`,
  `(?:${weAre}|${iAm})\\s+${recently}(?:getting married|engaged|newlyweds?)`,
  "(?:our|my)\\s+wedding\\s+(?:day\\s+)?(?:is|was)",
];
const personalEvent = new RegExp(
  `(?<![\\p{L}\\p{N}])(?:${lifeEventPatterns.join("|")})(?![\\p{L}\\p{N}])`,
  "giu",
);
// A negation, condition or wish just before the match: "not", "never",
// "if", "when", "wish", "hope", "someday". On December 10, 2026 the owner
// added past-time clauses ("the year", "since", "after"), so a birth or
// purchase told as history is never congratulated as news.
const hedged =
  /(?:\b(?:not|never|no|if|when|unless|wish|hope|hoping|someday|before|the year|since|after)|n['’]t)\s+(?:[\p{L}-]+\s+)?$/iu;

// A life event dated a year or more back, or months back, just after the
// match ("was born 16 months ago", "bought our house two years ago", "last
// year") is history, not news (December 10, 2026, with the past-time
// clauses above).
const dated =
  /^[^.!?\n]{0,20}?\b(?:(?:months|years|a year|one year) ago|last year)\b/iu;

// The evidence for a life event is the sentence that states it, or the
// matched words alone when that sentence is longer than an evidence quote
// may be. A quote that contains masked contact details is never cited.
export function personalLifeEvent(text: string) {
  for (const match of text.matchAll(personalEvent)) {
    const start = match.index;
    const end = start + match[0].length;
    if (hedged.test(text.slice(Math.max(0, start - 24), start))) continue;
    if (dated.test(text.slice(end, end + 32))) continue;
    const before = text.slice(0, start).search(/[^.!?\n]*$/u);
    const after = text.slice(end).search(/[.!?\n]|$/u);
    const sentence = text
      .slice(before, end + after + (/[.!?]/.test(text[end + after]) ? 1 : 0))
      .trim();
    const quote = [...sentence].length <= 160 ? sentence : match[0];
    if (!quote.includes(mask)) return quote;
  }
  return null;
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
  if (sarcasm.test(normalized) || promotion.test(normalized))
    return closed("view_only", "ambiguous");
  // A direct question or the author's own life event goes on to the
  // adapter (D-47).
  if (explicitLifeInsuranceQuestion(text) || personalLifeEvent(text))
    return null;
  if (lifeEvent.test(normalized))
    return closed("view_only", "life_event_only", "life_event");
  if (!mentionsLifeInsurance(normalized))
    return closed("view_only", "irrelevant", "unrelated", "unrelated");
  return closed("view_only", "ambiguous", "ambiguous", "relevant");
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

// The two kinds of eligible post (D-47), each with its intent, its one
// reason code and the rule that finds its evidence.
export const draftKinds = {
  question: {
    intent: "explicit_question",
    reason: "explicit_request",
    cite: explicitLifeInsuranceQuestion,
  },
  life_event: {
    intent: "life_event",
    reason: "life_event_signal",
    cite: personalLifeEvent,
  },
} as const;
export type DraftKind = keyof typeof draftKinds;

function kindOf(assessment: Assessment): DraftKind | null {
  const [reason, ...rest] = assessment.reasonCodes;
  for (const kind of ["question", "life_event"] as const) {
    const rule = draftKinds[kind];
    if (
      rest.length === 0 &&
      reason === rule.reason &&
      assessment.intent === rule.intent
    )
      return kind;
  }
  return null;
}

export function verifiedDraftContext(
  source: AssessmentSource,
  assessment: Assessment,
) {
  const body = source.text;
  const kind = kindOf(assessment);
  if (
    !body ||
    !kind ||
    assessment.sourceVersion !== source.sourceVersion ||
    assessment.policyVersion !== policyVersion ||
    assessment.eligibility !== "eligible" ||
    assessment.relevance !== "relevant" ||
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
    !quotes.some((quote) => quote === draftKinds[kind].cite(text))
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

  return { kind, text, language: "en" as const, evidenceQuotes: quotes };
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
  const kind =
    proposal.intent === "explicit_question"
      ? "question"
      : proposal.intent === "life_event"
        ? "life_event"
        : null;
  if (
    flags.size > 0 ||
    !kind ||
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
  // The adapter's evidence must hold what the rule for its kind finds: a
  // life-insurance question, or exactly the life-event sentence the rule
  // cites. An adapter can never make a post eligible on its own.
  const rule = draftKinds[kind];
  if (
    !evidence.some(({ start, end }) => {
      const quote = body.slice(start, end);
      return kind === "question"
        ? explicitLifeInsuranceQuestion(quote) !== null
        : quote === personalLifeEvent(body);
    })
  )
    return null;
  return {
    ...result,
    eligibility: "eligible",
    reasonCodes: [rule.reason],
    evidence,
  };
}

export type ModelVerdict = "request" | "not_request" | "unavailable";

// D-46: the local model may only veto. It is asked about a post the rules
// already found eligible, and a "not a request" answer makes the post
// view-only. For a life event (D-47), "request" means the model confirmed
// a sincere first-person event. It can never make a post eligible. Without an answer the rules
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
