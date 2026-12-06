import type { ReasonCode } from "../../domain/assessment";

export const assessmentReasonLabels: Record<ReasonCode, string> = {
  explicit_request: "Direct life-insurance question",
  education_only: "Educational context",
  life_event_only: "Life event without a direct request",
  irrelevant: "Outside the life-insurance topic",
  ambiguous: "Intent is ambiguous",
  insufficient_context: "Insufficient source context",
  unsupported_language: "Assessment language is unsupported",
  missing_attribution: "Source attribution is missing",
  vulnerable_context: "Sensitive or vulnerable circumstances",
  minor_context: "Source mentions a minor",
  unsafe_input: "Unsafe input or embedded instructions",
  source_unavailable: "Source text is unavailable",
  policy_uncertain: "Policy could not establish eligibility",
};
