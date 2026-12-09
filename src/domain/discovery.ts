import type { Eligibility, ReasonCode } from "./assessment";

export const runStatuses = [
  "running",
  "succeeded",
  "partial",
  "failed",
  "expired",
] as const;
export type RunStatus = (typeof runStatuses)[number];

export const providerErrors = [
  "PROVIDER_AUTH",
  "PROVIDER_FAILED",
  "PROVIDER_TIMEOUT",
  "PROVIDER_RATE_LIMITED",
] as const;
export type ProviderError = (typeof providerErrors)[number];

export type ErrorCode =
  | ProviderError
  | "INVALID_INPUT"
  | "UNAUTHENTICATED"
  | "NOT_FOUND"
  | "RATE_LIMITED"
  | "BUSY"
  | "PROVIDER_DISABLED"
  | "AI_DISABLED"
  | "AI_FAILED"
  | "INELIGIBLE"
  | "UNSAFE_DRAFT"
  | "CONFLICT"
  | "STALE_SOURCE"
  | "INVALID_OUTPUT"
  | "RUN_EXPIRED"
  | "UNAVAILABLE";

export type Issue = {
  code: ErrorCode;
  message: string;
  requestId: string;
  field?: string;
  retryAfterSeconds?: number;
};

export type Result<T> = { ok: true; data: T } | { ok: false; error: Issue };

export const syntheticSource = {
  provider: "synthetic",
  synthetic: true,
  label: "Synthetic Data",
} as const;

// Public Bluesky posts read through the official API (L2-01, D-38). Since
// D-39 they are assessed by policy rules and drafted only by the local model;
// SIGNAL never posts to the platform.
export const blueskySource = {
  provider: "bluesky",
  synthetic: false,
  label: "Bluesky",
} as const;

export const sources = {
  synthetic: syntheticSource,
  bluesky: blueskySource,
} as const;
export type ProviderKey = keyof typeof sources;
export type Source = (typeof sources)[ProviderKey];
export const providerKeys = Object.keys(sources) as ProviderKey[];

export type Run = {
  id: string;
  provider: ProviderKey;
  query: string;
  status: RunStatus;
  startedAt: string;
  leaseExpiresAt: string;
  finishedAt: string | null;
  resultCount: number;
  duplicateCount: number;
  invalidCount: number;
  expiredSourceCount: number | null;
  errorCode: ProviderError | "RUN_EXPIRED" | null;
  retryOf: string | null;
};

export type Conversation = {
  id: string;
  source: Source & { externalId: string; url: string | null };
  text: string | null;
  postedAt: string | null;
  tags: string[];
  version: number;
  seenVersion: number;
  eligibility: "unassessed" | Eligibility;
  reasonCodes: ReasonCode[];
};

export type Page<T> = { items: T[]; nextCursor: string | null };

export const issueMessages: Record<ErrorCode, string> = {
  INVALID_INPUT: "Check the submitted fields and try again.",
  UNAUTHENTICATED: "Sign in and try again.",
  NOT_FOUND: "This item is unavailable. Open Search History to find your runs.",
  RATE_LIMITED: "The search limit has been reached. Wait and try again.",
  BUSY: "A search is already running. Open Search History to check its status.",
  PROVIDER_DISABLED: "This source is unavailable. Select an enabled source.",
  PROVIDER_AUTH: "Source access is unavailable. Choose an enabled source.",
  PROVIDER_FAILED:
    "The source could not return all results. Try the search again.",
  PROVIDER_TIMEOUT:
    "The source took too long to respond. Try the search again.",
  PROVIDER_RATE_LIMITED:
    "The source reached its request limit. Wait and try again.",
  AI_DISABLED: "Draft generation is unavailable.",
  AI_FAILED: "The draft could not be generated. Try again from the source.",
  INELIGIBLE: "A current eligible assessment is required to generate a draft.",
  UNSAFE_DRAFT: "The proposed reply did not pass the draft policy.",
  CONFLICT:
    "This submission was already used. Open a new search and try again.",
  STALE_SOURCE:
    "The source changed or expired. Refresh the conversation before assessing it.",
  INVALID_OUTPUT: "The assessment could not verify its evidence. Try again.",
  RUN_EXPIRED: "This search expired before it finished. Run the search again.",
  UNAVAILABLE: "SIGNAL could not reach local storage. Try again shortly.",
};
