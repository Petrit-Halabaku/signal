# Application contracts

These are proposed internal contracts. Pages call server queries and browser forms call server actions. Next.js supplies their HTTP transport. The application has one explicit HTTP health handler. Validation and authorization apply at every entry, including direct invocation. [Next.js authentication guidance](https://nextjs.org/docs/app/guides/authentication) · [Domain states](DOMAIN.md)

P2-04 uses `GenerateInput` for fixture generation and opens the stored draft in Review. P2-05 adds edits, fixture regeneration and an explicit approval or rejection of the saved revision. Review opens one owned revision and shows its predecessor, recorded decision and any retained source evidence. Expired or unowned drafts resolve to the same unavailable detail. Scrubbed review records keep their retained metadata. [Backlog](BACKLOG.md#p2-05--edit-and-decide-a-draft)

P2-06 separates the stored run total, the current owner-visible sources with text, and the count skipped at search time because a source had expired. Older runs have an unknown expired-source skip count. Operational history shows safe audit states and reason codes. The unauthenticated readiness route returns only `status` with a no-store header.

## Shared shapes

```ts
type UUID = string; // Validated UUID
type IsoInstant = string; // Validated UTC ISO-8601
type ProviderKey = "synthetic"; // Extend only with an approved adapter
type RunStatus = "running" | "succeeded" | "partial" | "failed" | "expired";
type Eligibility = "unassessed" | "eligible" | "view_only" | "excluded";
type DraftState =
  "pending" | "superseded" | "withdrawn" | "approved" | "rejected";

type Query = { text: string; terms: string[]; tags: string[] };
type ReasonCode =
  | "explicit_request"
  | "life_event_signal"
  | "education_only"
  | "life_event_only"
  | "irrelevant"
  | "ambiguous"
  | "insufficient_context"
  | "unsupported_language"
  | "missing_attribution"
  | "vulnerable_context"
  | "minor_context"
  | "unsafe_input"
  | "source_unavailable"
  | "policy_uncertain";
type ErrorCode =
  | "INVALID_INPUT"
  | "UNAUTHENTICATED"
  | "NOT_FOUND"
  | "RATE_LIMITED"
  | "BUSY"
  | "PROVIDER_DISABLED"
  | "PROVIDER_AUTH"
  | "PROVIDER_FAILED"
  | "PROVIDER_TIMEOUT"
  | "PROVIDER_RATE_LIMITED"
  | "AI_DISABLED"
  | "AI_FAILED"
  | "INVALID_OUTPUT"
  | "INELIGIBLE"
  | "UNSAFE_DRAFT"
  | "STALE_SOURCE"
  | "CONFLICT"
  | "RUN_EXPIRED"
  | "UNAVAILABLE";

type Operation = { operationKey: UUID };
type PageInput = { cursor?: string; limit?: number };
type Page<T> = { items: T[]; nextCursor: string | null };
type Issue = {
  code: ErrorCode;
  message: string;
  requestId: UUID;
  field?: string;
  retryAfterSeconds?: number;
};
type Result<T> = { ok: true; data: T } | { ok: false; error: Issue };

type Run = {
  id: UUID;
  provider: ProviderKey;
  query: string;
  status: RunStatus;
  startedAt: IsoInstant;
  finishedAt: IsoInstant | null;
  resultCount: number;
  duplicateCount: number;
  invalidCount: number;
  expiredSourceCount: number | null;
  errorCode: ErrorCode | null;
  retryOf: UUID | null;
};
type Conversation = {
  id: UUID;
  source: {
    provider: ProviderKey;
    synthetic: boolean;
    label: string;
    url: string | null;
  };
  text: string | null;
  postedAt: IsoInstant | null;
  tags: string[];
  version: number;
  seenVersion: number;
  eligibility: Eligibility;
  reasonCodes: ReasonCode[];
};
type Assessment = {
  id: UUID;
  sourceVersion: number;
  policyVersion: string;
  engine: "rules" | "fixture" | "model";
  relevance: "relevant" | "unrelated" | "uncertain";
  intent:
    | "explicit_question"
    | "education"
    | "life_event"
    | "ambiguous"
    | "unrelated";
  eligibility: Exclude<Eligibility, "unassessed">;
  reasonCodes: ReasonCode[];
  evidence: Array<{ start: number; end: number }>;
};
type Draft = {
  id: UUID;
  conversationId: UUID;
  assessmentId: UUID;
  sourceVersion: number;
  revision: number;
  state: DraftState;
  text: string | null;
  origin: "generated" | "regenerated" | "operator_edit";
  parentId: UUID | null;
  updatedAt: IsoInstant;
};
type Decision = {
  id: UUID;
  draftId: UUID;
  outcome: "approved" | "rejected";
  reason: "inaccurate" | "unsafe" | "irrelevant" | "other" | null;
  decidedAt: IsoInstant;
};
type AuditEvent = {
  id: UUID;
  requestId: UUID;
  action: string;
  entityKind: string;
  entityId: UUID;
  previousState?: string;
  nextState?: string;
  reason?: string;
  at: IsoInstant;
};

type AssessInput = Operation & {
  runId: UUID;
  conversationId: UUID;
  sourceVersion: number;
};
type GenerateInput = AssessInput & { assessmentId: UUID };
type DraftVersionInput = Operation & {
  draftId: UUID;
  expectedRevision: number;
};
```

`ReasonCode` is the closed set in [AI processing](AI-PROCESSING.md). Source metadata is normalized for UI purposes. Server DTOs omit provider credentials, external cursor values, hashes and internal exception text. `seenVersion` identifies the run snapshot. A mismatch with `version` tells the operator the source has changed. Discovery results may include withheld records with null text. Settings and audit DTOs expose statuses and codes.

## Reads

Except for health, all pages require a verified operator session. Route and search parameters are parsed strictly. Read authorization is same-owner visibility for every related record. Non-owned and missing objects resolve the same way. Reads are idempotent. List sizes default to 20 and accept 1–50. Opaque, validated cursors bind filter and sort values and encode the final item keys. Set the next cursor to null at the end. Cursor parsing validates sort, filter, and last-item keys again.

| Contract                | Interface and input                                                                                                                                                                            | Success and pagination                                                                                                                                                            | Failure                                                                                        |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Search execution status | GET page data for `/discovery/[runId]`. `getRun({ runId })`.                                                                                                                                   | `Result<Run>`. A live duplicate can return running. Refresh every two seconds while running, up to lease expiry.                                                                  | `UNAUTHENTICATED`, `INVALID_INPUT`, `NOT_FOUND`, `UNAVAILABLE`.                                |
| Search results          | GET page data on the same route. `listResults({runId, filter?, sort?, ...PageInput})`. Filter is all, unassessed, eligible, view_only or excluded. Sort is returned order or newest.           | `Result<Page<Conversation>>`. Seek by immutable position for returned order. Newest uses non-null `postedAt` descending, then ID, with undated records last.                      | Same as run status.                                                                            |
| Conversation detail     | GET page data on `/discovery/[runId]?conversation=<uuid>`. `getConversation({runId, conversationId})`. Validate membership.                                                                    | `Result<{conversation: Conversation; assessment: Assessment \| null; draft: Draft \| null}>`. Return only the current assessment for action controls.                             | Same as run status. A purged record returns `NOT_FOUND`.                                       |
| Search history          | GET `/history`. `listRuns({status?, ...PageInput})`.                                                                                                                                           | `Result<Page<Run>>`. Seek by start time descending and ID.                                                                                                                        | Run status errors except `NOT_FOUND` for valid empty lists.                                    |
| Review inbox and detail | GET `/review?state=<state>&draft=<uuid>`. `listDrafts({state?, ...PageInput})` defaults to pending. `getReview({draftId})` supplies source, assessment, draft and optional immutable decision. | `Result<Page<Draft>>` by updated time descending and ID. Detail returns `Result<{draft: Draft; assessment: Assessment; conversation: Conversation; decision: Decision \| null}>`. | Run status errors. Stale/scrubbed history shows recorded outcome while hiding retired content. |
| Audit history           | GET page data on `/history?tab=audit`. `listAudit({entityId?, ...PageInput})`.                                                                                                                 | `Result<Page<AuditEvent>>`. Seek by time descending and ID.                                                                                                                       | History errors.                                                                                |
| Settings                | GET `/settings`. `getSettings()`.                                                                                                                                                              | `Result<{providers: Array<{key: string; state: "ready" \| "disabled"}>; aiMode: "fixture" \| "model" \| "disabled"}>`. Read-only capabilities and processing mode.                | `UNAUTHENTICATED`, `UNAVAILABLE`.                                                              |
| Operational health      | GET `/api/health`. No input or session.                                                                                                                                                        | HTTP 200 `{status:"ok"}` when local readiness and a bounded DB probe pass. `Cache-Control: no-store`.                                                                             | HTTP 503 `{status:"degraded"}`. No identifiers or external provider probes.                    |

## Mutations

All use POST via server actions. Session ownership controls the full target chain. Client authorization fields are rejected. Treat every action as an external input. Every mutating request includes a UUID operation key that remains constant through transport retries. Persist the action receipt and normalized input hash. Validate reuse against actor, action and fingerprint. Receipts can expire with the underlying records. Actions return typed results even though they have no public REST status contract.

| Action               | Request and validation                                                                                                                                                                                                         | Success and idempotency                                                                                                              | Operation-specific failures                                                           |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| `startDiscovery`     | `Operation & {provider: ProviderKey; query: string; retryOf?: UUID}`. Normalize and validate query, known enabled source and limits. Retry of a partial/failed/expired run requires same owner/query/provider and a fresh key. | `Result<Run>`. Original key returns existing run even during execution. Persist provider failure in the run and return its status.   | `PROVIDER_DISABLED`, `RATE_LIMITED`, `CONFLICT`, `NOT_FOUND`, `UNAVAILABLE`.          |
| `assessConversation` | `AssessInput`. Requires run membership, current source revision, supported and retained content. Screen exclusions before a model call.                                                                                        | `Result<Assessment>`. Reuse existing current assessment and same-key result. A known excluded record can return its rule assessment. | `STALE_SOURCE`, `AI_DISABLED`, `AI_FAILED`, `INVALID_OUTPUT`, `RATE_LIMITED`, `BUSY`. |
| `generateDraft`      | `GenerateInput`. Verify current eligible assessment, source, budget and available draft slot.                                                                                                                                  | `Result<Draft>`. Reserve and record the attempt once, create revision only after validation, and replay stored result.               | Above inference failures, plus `INELIGIBLE` or `CONFLICT`.                            |
| `regenerateDraft`    | `DraftVersionInput & {runId: UUID}`. Derive assessment/source from draft and verify membership. Requires a valid pending revision.                                                                                             | `Result<Draft>`. Replay creates no version. Success replaces pending revision atomically.                                            | Same inference, eligibility and conflict errors.                                      |
| `editDraft`          | `DraftVersionInput & {text: string}`. Normalize text, 40–600 characters, validate using current draft checks.                                                                                                                  | `Result<Draft>`. Commit new revision and supersession in one transaction. Replayed edit resolves to the committed revision.          | `INELIGIBLE`, `UNSAFE_DRAFT`, `STALE_SOURCE`, `CONFLICT`.                             |
| `approveDraft`       | `DraftVersionInput & {reviewAttested: true}`. Requires current checks and explicit confirmation of source review.                                                                                                              | `Result<Decision>`. One transaction finalizes draft and writes decision/audit. Replay returns that decision.                         | `INELIGIBLE`, `UNSAFE_DRAFT`, `STALE_SOURCE`, `CONFLICT`.                             |
| `rejectDraft`        | `DraftVersionInput & {reason: NonNullable<Decision["reason"]>}`. Requires pending revision and a closed reason code.                                                                                                           | `Result<Decision>`. Terminal decision and audit in one transaction. Replay returns the same decision.                                | `CONFLICT` on superseded or already decided revision.                                 |

Parse query input as NFC text with case-insensitive word and tag matching. Accept Unicode letters, marks and digits, interior apostrophes or hyphens for words, and underscores for tags. Treat query words as literal tokens and match all selected words and tags in the synthetic provider. Parse into `Query` on the server. Reject identifier-like query text when it resembles a contact or an external URL.

Lists alone take pagination. Each action may also return `INVALID_INPUT`, `UNAUTHENTICATED`, `NOT_FOUND`, `CONFLICT` for key misuse, or `UNAVAILABLE`. Numeric versions are positive safe integers. Every text field has a decoder limit and rejects unexpected keys. Use type-driven forms and a shared Zod parser on the server. Revalidate affected routes after successful commits and render field-specific text errors. Polling only reads state. [Database transactions](DATABASE.md#atomic-operations)

## Errors

| Code                                                                                                 | Meaning and recovery                                                                                                                                                                                                                    |
| ---------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `INVALID_INPUT`, `UNAUTHENTICATED`, `NOT_FOUND`                                                      | Fix the identified field, sign in again, or return to an owned list.                                                                                                                                                                    |
| `RATE_LIMITED`, `BUSY`                                                                               | Retry after the reported delay or current operation. An AI failure remains outside the inbox.                                                                                                                                           |
| `PROVIDER_DISABLED`, `PROVIDER_AUTH`, `PROVIDER_FAILED`, `PROVIDER_TIMEOUT`, `PROVIDER_RATE_LIMITED` | Use an enabled source or retry a transient error as a new run. An upstream permission failure needs operator configuration review.                                                                                                      |
| `AI_DISABLED`, `AI_FAILED`, `INVALID_OUTPUT`                                                         | Show AI mode or allow a bounded retry for eligible transient failures. Invalid outputs remain unavailable pending a deliberate retry. `AI_DISABLED` also reports a configuration or database identity refusal, before any read or call. |
| `INELIGIBLE`, `UNSAFE_DRAFT`                                                                         | Display the reason code and preserve allowed pending revisions.                                                                                                                                                                         |
| `STALE_SOURCE`, `CONFLICT`                                                                           | Refresh current source, draft or operation state and preserve in-progress UI text locally.                                                                                                                                              |
| `RUN_EXPIRED`, `UNAVAILABLE`                                                                         | Expired discovery can be intentionally retried. For storage outages, show a recoverable error and request ID.                                                                                                                           |

Use stable codes in telemetry and friendly messages in UI. Provider errors can appear as `Run.errorCode` after the run was recorded. Invalid page cursors and unsupported filters return validation errors. Terminal replay returns original receipts while referenced rows are visible.
