import type { ReasonCode } from "../../domain/assessment";

export const assessmentReasonLabels: Record<ReasonCode, string> = {
  explicit_request: "Direct life-insurance question",
  life_event_signal: "The author's own life event",
  education_only: "Educational context",
  life_event_only: "Life event that is not clearly the author's own",
  irrelevant: "No life event or life-insurance topic",
  ambiguous: "No direct question or personal life event",
  insufficient_context: "Too short or too long to judge",
  unsupported_language: "Not in English",
  missing_attribution: "Source attribution is missing",
  vulnerable_context: "Sensitive or vulnerable circumstances",
  minor_context: "Source mentions a minor",
  unsafe_input: "Unsafe input or embedded instructions",
  source_unavailable: "Source text is unavailable",
  policy_uncertain: "Contains contact details or unclear context",
  model_declined: "Local model did not confirm a request or personal event",
};
