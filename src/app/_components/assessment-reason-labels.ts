import type { ReasonCode } from "../../domain/assessment";

export const assessmentReasonLabels: Record<ReasonCode, string> = {
  explicit_request: "Direct life-insurance question",
  education_only: "Educational context",
  life_event_only: "Life event without a direct request",
  irrelevant: "Outside the life-insurance topic",
  ambiguous: "No direct life-insurance question",
  insufficient_context: "Too short or too long to judge",
  unsupported_language: "Not in English",
  missing_attribution: "Source attribution is missing",
  vulnerable_context: "Sensitive or vulnerable circumstances",
  minor_context: "Source mentions a minor",
  unsafe_input: "Unsafe input or embedded instructions",
  source_unavailable: "Source text is unavailable",
  policy_uncertain: "Contains contact details or unclear context",
  model_declined: "Local model judged it not a request for help",
};
