import {
  explicitLifeInsuranceQuestion,
  personalLifeEvent,
  type AssessmentAdapter,
} from "../../domain/assessment";

// Deterministic assessment for live posts (D-39). No model is involved. The
// shared screen has already excluded risk, non-English, educational,
// sarcastic and off-topic posts, so this only confirms a life-insurance
// question (D-45: anywhere in the post, or an opening question word without
// "?") or the author's own life event (D-47) and cites it as the evidence.
// A question wins when a post has both. The text it receives has contact
// details masked, and any masking keeps a post view-only, so a post that
// names a person, link or number is never drafted.
export const assessRules: AssessmentAdapter = ({ text }) => {
  const question = explicitLifeInsuranceQuestion(text);
  if (question)
    return {
      relevance: "relevant",
      intent: "explicit_question",
      flags: [],
      evidenceQuotes: [question],
    };
  const event = personalLifeEvent(text);
  return event
    ? {
        relevance: "relevant",
        intent: "life_event",
        flags: [],
        evidenceQuotes: [event],
      }
    : {
        relevance: "uncertain",
        intent: "ambiguous",
        flags: ["uncertain"],
        evidenceQuotes: [],
      };
};
