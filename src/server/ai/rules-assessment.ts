import {
  explicitLifeInsuranceQuestion,
  type AssessmentAdapter,
} from "../../domain/assessment";

// Deterministic assessment for live posts (D-39). No model is involved. The
// shared screen has already excluded risk, non-English, educational,
// sarcastic, life-event-only and off-topic posts, so this only confirms a
// life-insurance question (D-45: anywhere in the post, or an opening
// question word without "?") and cites it as the evidence. The text it
// receives has contact details masked, and any masking keeps a post
// view-only, so a post that names a person, link or number is never drafted.
export const assessRules: AssessmentAdapter = ({ text }) => {
  const question = explicitLifeInsuranceQuestion(text);
  return question
    ? {
        relevance: "relevant",
        intent: "explicit_question",
        flags: [],
        evidenceQuotes: [question],
      }
    : {
        relevance: "uncertain",
        intent: "ambiguous",
        flags: ["uncertain"],
        evidenceQuotes: [],
      };
};
