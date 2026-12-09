import {
  explicitLifeInsuranceQuestion,
  personalLifeEvent,
  type AssessmentAdapter,
} from "../../domain/assessment";

const fixtureQuestions = new Set([
  "What questions should I ask when comparing term and whole life insurance?",
  "What does the ‘term’ in term life insurance mean?",
  "How do I compare the length of a term life insurance policy?",
]);

// D-47: the labelled synthetic life events.
const fixtureLifeEvents = new Set([
  "Moved into our first house this weekend.",
  "We just welcomed our first baby last week.",
  "Just launched my own bakery after years of planning!",
]);

export const assessFixture: AssessmentAdapter = ({ text }) => {
  const question = explicitLifeInsuranceQuestion(text);
  // The bundled fixtures open with their question or life event; anything
  // else abstains.
  const opens = question !== null && text.trimStart().startsWith(question);
  const tail = opens ? text.trimStart().slice(question.length).trim() : "";
  if (
    opens &&
    fixtureQuestions.has(question) &&
    (tail === "" || tail.toLowerCase() === "#lifeinsurance")
  )
    return {
      relevance: "relevant",
      intent: "explicit_question",
      flags: [],
      evidenceQuotes: [question],
    };
  const event = personalLifeEvent(text);
  return event !== null &&
    fixtureLifeEvents.has(event) &&
    text.trimStart().startsWith(event)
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
