import {
  explicitLifeInsuranceQuestion,
  type AssessmentAdapter,
} from "../../domain/assessment";

const fixtureQuestions = new Set([
  "What questions should I ask when comparing term and whole life insurance?",
  "What does the ‘term’ in term life insurance mean?",
  "How do I compare the length of a term life insurance policy?",
]);

export const assessFixture: AssessmentAdapter = ({ text }) => {
  const question = explicitLifeInsuranceQuestion(text);
  const tail = question ? text.trimStart().slice(question.length).trim() : "";
  return question &&
    fixtureQuestions.has(question) &&
    (tail === "" || tail.toLowerCase() === "#lifeinsurance")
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
