# PostgreSQL design

P2-01 and P2-02 implement discovery runs, audit events, conversations, run membership and discovery transactions. P2-03 adds assessments with an owner-scoped write transaction. Later entities and maintenance operations describe subsequent backlog tickets. The application uses UUIDs for IDs and UTC `timestamptz` values. Retention values are assessment defaults. [Decisions](../DECISIONS.md) · [Deployment](DEPLOYMENT.md#local-supabase-for-discovery) · [PostgreSQL constraints](https://www.postgresql.org/docs/current/ddl-constraints.html)

## Conventions

All columns are `NOT NULL` with no default unless marked nullable (`?`) or given a default. Every table with a standalone `id` uses `uuid DEFAULT gen_random_uuid()` as primary key and adds `UNIQUE(owner_id, id)` for scoped references. All app tables have `owner_id uuid REFERENCES auth.users(id) ON DELETE CASCADE`. Scoped foreign keys include `owner_id` on both sides and enforce same-owner references. Fields with a set of allowed strings use text with a check. Stay within code-point limits using `char_length`. Use parameterized calls and explicit grants.

### `discovery_runs`

- **Columns.** Base identity, `provider_key text`, `query_text text`, `operation_key uuid`, `input_hash text`, `status text DEFAULT 'running'`, `started_at timestamptz DEFAULT now()`, `lease_expires_at timestamptz`, `finished_at timestamptz?`, `expires_at timestamptz DEFAULT now() + interval '30 days'`, `retry_of uuid?`, `result_count integer DEFAULT 0`, `duplicate_count integer DEFAULT 0`, `invalid_count integer DEFAULT 0`, `error_code text?`.
- **References and checks.** Owner-scoped retry FK to the parent run, null only `retry_of` on parent deletion. Unique owner/key, a partial unique index on owner for running rows, index `(owner_id, started_at DESC, id DESC)` for history and rate checks. Index `expires_at` for purge, and `(owner_id, retry_of)` for the FK. Restrict provider keys to configured schema values (initially `synthetic`). Check query and SHA-256 hex lengths, counts at least zero and result count at most 20. Running requires null finished time/error and zero results. Succeeded requires finish time and null error. Partial requires finish time, error and a positive count. Failed and expired require finish time/error and zero results. Lease must follow start time.
- **Lifecycle.** Owner-visible for 30 days, latest lease displayed before cleanup. Purge cascades memberships and related execution records. A recorded count describes the run at completion.

### `conversations`

- **Columns.** Base identity, `provider_key text`, `external_id text` (1–512), `source_url text?` (up to 2,048), `body text?` (1–4,000 when present), `source_version integer DEFAULT 1`, `content_hash text`, `language text?`, `tags text[] DEFAULT '{}'`, `posted_at timestamptz?`, `first_seen_at timestamptz DEFAULT now()`, `last_seen_at timestamptz DEFAULT now()`, `expires_at timestamptz`, `availability text DEFAULT 'available'`.
- **References and checks.** Unique owner/provider/external ID. Availability is `available` or `withheld`. Available requires body text, withheld requires null body and URL. Synthetic URLs are null. Validate live URL origin, language, tag count (maximum 10) and tag length (maximum 64) before writing. Check hash length, positive source version and ordered timestamps. Index expiry and `(owner_id, last_seen_at DESC, id DESC)` for owned lookups.
- **Lifecycle.** Preserve a fingerprint of canonical text and metadata for change detection. Omit disallowed material at acquisition. For sensitive live records, drop at the adapter/policy boundary and retain aggregate counts only. Synthetic fixture rows may show fictional excluded context. A version change updates the same stable record, withdraws pending drafts and scrubs earlier draft bodies and evidence offsets in the same transaction. A rediscovery does not renew an unchanged snapshot's expiry. Hard-delete with dependent text and decisions on purge or source removal.

### `run_results`

- **Columns.** `owner_id`, `run_id uuid`, `conversation_id uuid`, `position smallint` (1–20), `seen_version integer` (positive), `created_at timestamptz DEFAULT now()`.
- **References and checks.** Primary key owner/run/conversation. Scoped run and conversation FKs cascade. Unique owner/run/position for pagination. Index `(owner_id, conversation_id)` for source purge. Finalization verifies that the run and record provider match and the shown version is current at insertion.
- **Lifecycle.** Accessible while both parent rows are visible. A later change leaves membership and observed version readable, with the source shown as updated. Deletion removes membership.

### `assessments`

- **Columns.** Base identity, `conversation_id uuid`, `source_version integer` (positive), `policy_version text`, `engine text`, `relevance text`, `intent text`, `eligibility text`, `reason_codes text[]`, `evidence jsonb DEFAULT '[]'`, `ai_execution_id uuid?`, `created_at timestamptz DEFAULT now()`.
- **References and checks.** Owner-scoped conversation FK cascades and AI attempt FK nulls only the optional execution reference on purge. Unique owner/conversation/source version/policy version. Add unique owner/ID/conversation/source version for the draft FK. Use the enumerations in [AI processing](AI-PROCESSING.md). Enforce eligible only with explicit-question intent, relevant topic and no blocking reason. Require 1–5 reasons and a JSON array of at most three ranges. Validate offsets and source version at write time. Index execution FK columns.
- **Lifecycle.** Assessment and evidence are immutable for the current source/policy. Purge with its conversation. If material source changes, scrub archived evidence and verify that historical assessments are no longer eligible for actions.
- **P2-03 implementation.** The service-only assessment transaction rechecks owned run membership, source version and availability before writing a decision and audit receipt. Owners can read the current visible source's assessment. A source update or withholding scrubs historical evidence. The AI execution reference is scheduled with the execution table in P2-04.

### `response_drafts`

- **Columns.** Base identity, `conversation_id uuid`, `assessment_id uuid`, `source_version integer`, `revision integer`, `state text DEFAULT 'pending'`, `body text?` (40–600 when present), `origin text`, `validation_version text`, `parent_id uuid?`, `ai_execution_id uuid?`, `created_at timestamptz DEFAULT now()`, `state_changed_at timestamptz DEFAULT now()`.
- **References and checks.** Scoped composite assessment FK on owner/assessment/conversation/source version cascades. Parent and execution FKs are scoped and can null only their own optional ID on deletion. Unique owner/conversation/revision is indexed, as are owned assessment, parent and execution FKs. Partial unique owner/conversation for pending rows. Partial unique owner/conversation/source version for approved or rejected rows. Index `(owner_id, state, state_changed_at DESC, id DESC)` for inbox. States follow the [domain model](DOMAIN.md#response-draft). Revision/source version are positive, pending requires body and current validation, and origins are `generated`, `regenerated` or `operator_edit`. Require a parent for edits and regeneration, and verify parent conversation in the transaction.
- **Lifecycle.** A new revision preserves the previous state with a supersession transition. Scrub or purge with the source under the retention policy. Historical decision rows may retain reason metadata for reviewed, scrubbed versions until their source is purged.

### `review_decisions`

- **Columns.** Base identity, `draft_id uuid`, `outcome text`, `reason_code text?`, `created_at timestamptz DEFAULT now()`.
- **References and checks.** Owner-scoped draft FK cascades. Unique owner/draft; outcome `approved` or `rejected`. Approved has no reason code. Rejected uses a closed reason such as `inaccurate`, `unsafe`, `irrelevant` or `other`. Writes occur only in the review transaction.
- **Lifecycle.** Immutable with one terminal decision per revision. Owner can read it with authorized historical drafts. Purge with its draft.

### `audit_events`

- **Columns.** Base identity, `request_id uuid`, `action text`, `entity_kind text`, `entity_id uuid`, `from_state text?`, `to_state text?`, `reason_code text?`, `operation_key uuid?`, `input_hash text?`, `created_at timestamptz DEFAULT now()`, `expires_at timestamptz DEFAULT now() + interval '30 days'`.
- **References and checks.** Event enums cover run creation/completion, assessment, revision changes, generation failure, review and deletion. Entity ID is the internal UUID with no FK so the event can record a purge. Use a partial unique index `(owner_id, action, operation_key)` when keyed. Key and hash must accompany each other. Add owner/time/ID history and expiry indexes. Choose the action's stable entity ID as its replay receipt.
- **Lifecycle.** Append-only for app actions. Owner can read their events. Purge uses privileged maintenance. Store no queries, message excerpts, author identifiers or arbitrary JSON.

### `ai_executions`

- **Columns.** Base identity, `run_id uuid`, `conversation_id uuid`, `source_version integer`, `policy_version text`, `operation text`, `operation_key uuid`, `input_hash text`, `attempt smallint DEFAULT 1`, `engine text`, `model_id text`, `prompt_version text`, `status text DEFAULT 'reserved'`, `reserved_microusd integer DEFAULT 0`, `actual_microusd integer?`, `input_tokens integer?`, `output_tokens integer?`, `latency_ms integer?`, `error_code text?`, `started_at timestamptz DEFAULT now()`, `lease_expires_at timestamptz`, `finished_at timestamptz?`, `result_id uuid?`.
- **References and checks.** Owner/run/conversation FK to membership cascades. Unique owner/operation/key/attempt and a partial unique index on owner for reserved rows. Index `(owner_id, started_at)`, `(owner_id, run_id, conversation_id)` and `(owner_id, run_id, started_at)` for budgets and FK. Operation `assess`, `generate` or `regenerate`; status `reserved`, `succeeded`, `failed` or `expired`. Attempt is 1 or 2. Usage values are nonnegative. Success requires result and finish time, failure requires safe code and finish time. A result UUID identifies an assessment or draft. Do not log request/response content.
- **Lifecycle.** Server-only raw rows. Lightweight owner-facing status can come from the action or audit DTO. Purge with membership. Unconfirmed billed usage retains the reservation for budget accounting.

## Ownership and access

Enable RLS on every app table. Revoke anonymous access. Grant authenticated users SELECT on the required read tables with `owner_id = (select auth.uid())` and expiry/parent-visibility checks. Restrict SELECT columns to the DTO needs. Deny direct client INSERT, UPDATE, DELETE and EXECUTE on mutation functions. Service-role-only execution of narrow, invoker-mode functions performs writes with explicit owner and scope checks after Next.js verifies the session. No `SECURITY DEFINER` function is needed. Set grants explicitly per migration, including revoking default function EXECUTE from PUBLIC, anon and authenticated. Keep elevated clients server-only, and use least-privilege grants for any future job role. [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) · [Securing the Data API](https://supabase.com/docs/guides/api/securing-your-api)

## Atomic operations

- **Reserve discovery.** Within a short owner-scoped transaction lock, expire stale reservations and check key, request hash, throughput and concurrency. Insert the run and audit event together. Claim a provider result only while the lease is live. Finalization upserts conversations by owner/provider/external ID, deduplicates memberships and writes count, terminal status and audit together. A repeat or out-of-order completion cannot change a terminal run.
- **Reserve inference.** Lock the owner for concurrency and budget, check membership and current source/policy, then insert an attempt before calling the model outside the transaction. Compare key and input hash on repeats. Finalize a valid result and execution receipt atomically. Timeouts leave a safe failure or an expiring reservation. An expired or stale worker cannot publish its result to the inbox.
- **Write revisions and decide.** Lock the conversation then current draft. Match owner, source version, assessment policy, freshness, expected draft/version and current validation. Revalidate before edit or approval. A valid regeneration checks the same expectations again after inference. Supersede and append the new row atomically with an audit event. A decision updates a single pending revision, inserts its immutable decision and writes the receipt in one transaction. Constraint violations caused by races map to conflict, with no partial writes.
- **Purge.** Exclude expired records at read and write time before maintenance runs. The cleanup transaction deletes expired or removed sources and dependent data and removes expired audit events and runs. Process bounded batches. A dry run reports counts only. Verify content deletion and audit retention with an injected clock. [Privacy](PRIVACY.md)
