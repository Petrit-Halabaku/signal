import { evaluateConversation } from "../../domain/assessment";
import { assessRules } from "../../server/ai/rules-assessment";
import { describeDecision } from "./outcome";

// Runs SIGNAL's eligibility policy on text typed into the home page. This is
// the deterministic rules path that live posts take (D-39). It runs in the
// browser and sends nothing anywhere.
export async function assessText(text: string) {
  const decision = await evaluateConversation(
    {
      provider: "synthetic",
      fixtureId: "fixture-home-playground",
      url: null,
      text,
      language: "en",
      sourceVersion: 1,
    },
    assessRules,
    "rules",
  );
  return describeDecision(text, decision);
}
