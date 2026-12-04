# Domain model

One operator owns each data set. One bounded context covers search, suggestion and review. See the [glossary](../GLOSSARY.md) and [database](DATABASE.md) for terms, constraints, access and retention.

| Entity          | Identity and responsibility                                                  | Required and optional data                                                                                                                                                     | Lifecycle and invariants                                                                                                                    |
| --------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Operator        | Verified Supabase Auth user UUID. Actor and owner for every row they create. | Auth-provided identity only. Application rows keep the UUID.                                                                                                                   | Created by local seed or authorized admin. Account removal revokes access and purges owned records.                                         |
| Workspace       | Deferred. Account ownership is the access boundary.                          | Future workspace membership and roles would need a separate design.                                                                                                            | Keep shared views and cross-owner decisions outside the initial workflow.                                                                   |
| Source provider | Server registry key and adapter.                                             | Key, label, mode, capabilities. Optional server-held access configuration for an approved live source.                                                                         | Disabled until permission and verification gates pass. Results inherit trusted attribution from the adapter.                                |
| Search query    | Immutable value on the discovery run.                                        | Normalized words and hashtags, display value, selected provider through the run.                                                                                               | Reject malformed values. Reuse the query for a deliberate run retry. Model saved queries separately when needed.                            |
| Discovery run   | UUID and unique owner/key. One search attempt.                               | Query, provider, input fingerprint, status, lease and start time. Optional previous run, end time and safe error.                                                              | Receives deduplicated result memberships. Completed states remain historical.                                                               |
| Conversation    | UUID and unique owner/provider/external ID.                                  | Source identity, text if retained, version, fingerprint, tags, acquisition time, expiry. Optional URL, source timestamp and language.                                          | Change in material context increments version. Withheld or expired material cannot support a draft. Rediscovery links to the same identity. |
| Run result      | Owner/run/conversation key.                                                  | Position, source version seen, time linked.                                                                                                                                    | Stable ordering. Old runs can show the current text with a changed indicator. Expired records drop out with historical counts preserved.    |
| Assessment      | UUID and unique owner/conversation/source version/policy version.            | Context, relevance, eligibility, reason codes, evidence offsets. Optional model execution reference.                                                                           | Immutable within its source and policy version. Retry transient failures without inventing findings. Eligibility expires with the source.   |
| Response draft  | UUID and unique owner/conversation/revision.                                 | Assessment ID, revision, state, validation version, origin and timestamps. Text can be scrubbed after withdrawal or source change. Optional parent revision and model attempt. | One pending revision per conversation. Create, replace or approve only when the assessment is current and eligible.                         |
| Review decision | UUID, unique draft revision.                                                 | Owner, draft revision, outcome and recorded time. Rejection requires an enumerated reason.                                                                                     | Explicit and immutable. Approval records a wording decision inside SIGNAL.                                                                  |
| Audit event     | UUID. Mutation receipt for actions with idempotency keys.                    | Owner, action, entity ID, safe reason/state, time, request ID. Optional key, fingerprint and result metadata.                                                                  | Appends with its mutation and expires on schedule. Excludes source text, draft bodies and provider IDs.                                     |
| AI execution    | UUID and unique owner/action/key/attempt.                                    | Run and conversation, operation, status, prompt version, engine/model, reservation and start. Optional usage, duration, safe failure code, result ID and completion time.      | Failed or timed-out attempts create no draft. Success binds the result to the exact source and policy versions.                             |

## Discovery run

```text
create -> running -> succeeded | partial | failed | expired
```

A successful empty search has zero results. Partial requires at least one stored result and a safe failure reason. Failed and expired runs have zero saved results. Late results are rejected by checking running status and the live lease. Terminal attempts remain immutable. A deliberate retry uses a new key, the same query and provider, and a reference to the terminal run. Stale leases appear expired immediately and are finalized at the next safe write or cleanup.

## Response draft

```text
generate -> pending -> approved | rejected | superseded | withdrawn
save edit or successful regeneration -> old pending superseded + new pending
source changes, expiry, or policy withdrawal -> pending becomes withdrawn
```

Draft creation, edit, regeneration and approval require current source and policy versions, an eligible assessment, a live availability window and current draft validation. A saved edit creates a new revision, preserving earlier revisions within retention. A failed edit or regeneration leaves the current pending revision intact. Conditional writes check the submitted draft ID and revision. Excluded records have no manual override. A terminal review closes drafting for that source version. A changed version requires a fresh assessment. Retire old draft text when material source content changes.

## Review decision

```text
undecided (decision row absent) -> approved | rejected
```

An authenticated owner can finalize their current pending revision. The database updates the draft, inserts the immutable decision and appends an audit event in one transaction. Replays with the same key and fingerprint return the existing receipt. Different concurrent decisions conflict after the first commit. Rejection stays available while a draft is pending, including when a human reviewer finds a safety issue. A withdrawn or expired revision cannot be edited or approved. Source purge removes associated decisions and drafts with their content. Minimal audit events follow independent expiry. [Privacy](PRIVACY.md)
