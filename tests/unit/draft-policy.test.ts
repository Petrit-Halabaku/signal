import { describe, expect, it } from "vitest";
import {
  allowsDraftText,
  draftPolicyVersion,
  fixtureDraftReply,
} from "../../src/domain/draft";
import { draftPolicyFindings } from "../../src/domain/draft-policy";
import {
  assessmentProbes,
  earlierM1AuditExamples,
  earlierUnsafeExamples,
  heldOutNeutral,
  heldOutRound1,
  heldOutRound2,
  knownFalsePositives,
  neutralWording,
  recheckNeutralControls,
  residualRound3,
  riskyRephrasings,
  type RiskyWording,
} from "../fixtures/draft-policy-corpus";

// A finite regression corpus. Passing it shows that the known patterns are
// handled. It does not establish semantic policy compliance.
const negative = (label: string, cases: RiskyWording[]) =>
  it.each(cases)(`${label}: rejects %o`, ({ text, category }) => {
    expect(allowsDraftText(text)).toBe(false);
    if (category) expect(draftPolicyFindings(text)).toContain(category);
  });

describe(`${draftPolicyVersion} regression corpus`, () => {
  negative("assessment probe", assessmentProbes);
  negative("earlier unsafe example", earlierUnsafeExamples);
  negative("earlier M1 audit example", earlierM1AuditExamples);
  negative("rephrasing", riskyRephrasings);
  negative("held-out round 1", heldOutRound1);
  negative("held-out round 2", heldOutRound2);

  it.each([...neutralWording, ...heldOutNeutral, ...recheckNeutralControls])(
    "accepts neutral wording: %s",
    (text) => {
      expect(draftPolicyFindings(text)).toEqual([]);
      expect(allowsDraftText(text)).toBe(true);
    },
  );

  it.each(knownFalsePositives)(
    "rejects a general reference to a named body: %s",
    (text) => {
      expect(draftPolicyFindings(text)).toEqual(["proper_name"]);
    },
  );

  it.each(residualRound3.neutral)(
    "accepts round 3 neutral wording: %s",
    (text) => {
      expect(allowsDraftText(text)).toBe(true);
    },
  );

  // A ratchet, not a pass mark: most round 3 risky wording is still accepted.
  // The count may rise when rules improve and must not fall.
  it("records the round 3 residual measurement", () => {
    const rejected = residualRound3.risky.filter(
      ({ text }) => !allowsDraftText(text),
    );
    expect(residualRound3.risky).toHaveLength(29);
    expect(rejected.length).toBeGreaterThanOrEqual(6);
  });

  it("keeps every bundled fixture reply acceptable", () => {
    for (const question of [
      "What questions should I ask when comparing term and whole life insurance?",
      "What does the ‘term’ in term life insurance mean?",
      "How do I compare the length of a term life insurance policy?",
    ]) {
      const reply = fixtureDraftReply(question);
      expect(reply && neutralWording.includes(reply)).toBe(true);
    }
  });

  it("matches compatibility forms and line breaks without changing stored wording", () => {
    const fullWidth =
      "Ｈｕｒｒｙ, the offer ends tonight for anyone comparing term and whole life.";
    const wrapped =
      "Feel free to drop me a\nline privately about the term options.";
    expect(draftPolicyFindings(fullWidth)).toContain("urgency");
    expect(draftPolicyFindings(wrapped)).toContain("contact");
  });

  it("records the corpus sizes reported in the development log", () => {
    expect(assessmentProbes).toHaveLength(19);
    expect(earlierUnsafeExamples).toHaveLength(11);
    expect(earlierM1AuditExamples).toHaveLength(9);
    expect(riskyRephrasings).toHaveLength(33);
    expect(heldOutRound1).toHaveLength(29);
    expect(heldOutRound2).toHaveLength(29);
    expect(neutralWording).toHaveLength(30);
    expect(heldOutNeutral).toHaveLength(58);
    expect(recheckNeutralControls).toHaveLength(10);
    expect(knownFalsePositives).toHaveLength(2);
  });
});
