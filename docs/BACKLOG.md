# Phase 2 implementation backlog

This is SIGNAL's authoritative implementation backlog. P0, P1 and P2 are priorities within it. P0 is required for the assessment. P1 is useful if delivery and approvals allow it. P2 is later work. Use [TASKS.md](../TASKS.md#phase-2) for verified status and [HANDOFF.md](../HANDOFF.md#next-implementation-action) for the next ticket and its dependencies. Apply the [synchronization protocol](../AGENTS.md#roadmap-and-backlog-synchronization-protocol) at each checkpoint.

| Order | Ticket                                               | Priority       | Dependencies                                     |
| ----- | ---------------------------------------------------- | -------------- | ------------------------------------------------ |
| 1     | P2-01 · Sign in and persist a synthetic run          | P0             | Phase 1 handoff                                  |
| 2     | P2-02 · Discover and reopen attributable results     | P0             | P2-01                                            |
| 3     | P2-03 · Assess and explain eligibility               | P0             | P2-02                                            |
| 4     | P2-04 · Generate a validated contextual draft        | P0             | P2-03; model authorization for real inference    |
| 5     | P2-05 · Edit and decide a draft                      | P0             | P2-04                                            |
| 6     | P2-06 · Inspect history, provider status and health  | P0             | P2-05                                            |
| 7     | P2-07 · Verify accessibility, retention and recovery | P0             | P2-06                                            |
| 8     | P2-08 · Rehearse and package submission              | P0             | P2-07                                            |
| 9     | L2-01 · Verify and enable one live source            | Conditional P1 | P2-03, P2-07; written permission and test access |
| 10    | P2-09 · Add an operational overview                  | P1             | P2-06                                            |
| 11    | P2-10 · Save and rerun search definitions            | P2             | P2-02                                            |

Live search is a submission capability when an approved provider is available. If that gate stays open, deliver and label the synthetic path, and record the blocker. Draft generation must exercise a real approved model over the synthetic data to claim real inference. Fixture-only evaluation can continue independently while the model gate is open.

## P2-01 · Sign in and persist a synthetic run

- **Objective:** A seeded operator signs in, submits a small search and can reopen the resulting run on a fresh session.
- **Priority and dependencies:** P0. Phase 1 handoff and a working local Supabase CLI/container runtime.
- **Expected modules:** `supabase/` local config and run migration, `src/server/auth/`, `src/server/persistence/`, `src/app/sign-in/` and discovery route/action, `tests/integration/`.
- **Scope:** Local credentials only, owner RLS and action validation, one bounded synthetic run path and ready/running/terminal display. Preserve the foundation route while the product shell is provisional. Use a sample fixture and stable operation key.
- **Out of scope:** Shared workspaces, external account setup, production deployment, model or provider credentials.
- **Acceptance:** Seed two synthetic operators. After valid sign-in, create one run with keyword or tag input. Reload and restart the app, then reopen it. A repeated key creates one row, an invalid query creates none, and a second operator cannot read or write it.
- **Required tests:** Local migration reset, two-user RLS query, action idempotency and input fixtures, Chromium happy-path sign-in/reload.
- **Decisions and skills:** D-10/D-12/D-13. Supabase, Supabase Postgres best practices, Next.js, verification.
- **Done:** Disposable local reset, seeded sign-in and persisted run verified. Document host prerequisites and commands. If the existing CLI is unusable, use the isolated version check in [deployment](DEPLOYMENT.md) and record the outcome before selecting persistence tooling.

## P2-02 · Discover and reopen attributable results

- **Objective:** Find matching fictional conversations using a few keywords or hashtags and see the run and its source details.
- **Priority and dependencies:** P0. P2-01.
- **Expected modules:** `src/features/discovery/`, `src/domain/`, `src/server/providers/`, discovery detail and history pages, source/membership migration and fixtures.
- **Scope:** Normalization, overlap deduplication, status and limits, attribution, selection, result filter/sort, successful empty and bounded failure/retry states. Store runs and memberships transactionally.
- **Out of scope:** Real provider calls, author profiles, unsupported source media, background work.
- **Acceptance:** Correct query matching for words and tags. Duplicate pages do not duplicate the owner's records. Prior runs show persisted results, correct counts and status. Partial results preserve valid items. Disabled live providers make zero calls. Every fictional row has a label.
- **Required tests:** Provider contract, empty and partial paths, duplicate/race conditions, late completion after lease, owner isolation, Chromium source detail and history.
- **Decisions and skills:** D-11/D-13/D-16. Domain modeling, Supabase, Next.js, web-design-guidelines.
- **Done:** Run the repeatable discovery scenario from a new seed. Report counts, time bounds and test evidence.

## P2-03 · Assess and explain eligibility

- **Objective:** The operator can see what makes a conversation eligible, view-only or excluded.
- **Priority and dependencies:** P0. P2-02.
- **Expected modules:** `src/domain/` policy and DTOs, `src/server/ai/` fixture assessment adapter, assessment migration and action, conversation analysis panel.
- **Scope:** Deterministic screening, versioned reasoning and literal evidence validation, explicit assessment action and reason labels. Bind policy to current source and hide unsafe draft controls.
- **Out of scope:** Changing geographic scope or permitting vulnerable or inferred life-event outreach, real model activation.
- **Acceptance:** Explicit fixtures have current eligible assessments. Educational, vague, irrelevant, vulnerable, minor and instruction fixtures remain closed for drafting. Forged owner/version, expired source and fabricated evidence fail.
- **Required tests:** E-01 through E-14, same-owner state, stale versions and eligibility transition cases. Assert zero inference requests for hard exclusion.
- **Decisions and skills:** D-14/D-15/D-16. Domain modeling, AI SDK structured output guidance, Supabase.
- **Done:** Eligibility is reproducible via the same UI and write boundary used by drafting. Record the tested policy version and cases.

## P2-04 · Generate a validated contextual draft

- **Objective:** Request a grounded suggestion for an eligible conversation and open the pending draft in Review.
- **Priority and dependencies:** P0. P2-03. Real-model activation requires approved runtime, model and processing boundary. Fixture work proceeds independently.
- **Expected modules:** `src/server/ai/`, `src/features/review/`, `src/app/review/`, draft/execution migrations and evaluation harness.
- **Scope:** Versioned prompts and strict output schemas, fixture model adapter, narrow approved real adapter, bounded reservation, retry and rejection paths. Store one pending validated revision and provenance.
- **Out of scope:** Agent tools, model fallback, production data transfer, paid provisioning without approval.
- **Acceptance:** A current assessment produces a grounded draft for operator review. Malformed output, ineligible requests, missing evidence, source changes and over-budget calls create no pending draft. One real-model verification over synthetic data demonstrates context handling when approved.
- **Required tests:** E-14 through E-19 and E-21 through E-23. Test atomic budget/attempt reservations, replay, unapproved adapter egress and a Chromium generation path. Record authorized real-model latency, parse and policy results separately.
- **Decisions and skills:** D-13/D-14/D-15/D-16. AI SDK, Supabase, verification.
- **Done:** Fixture and allowed model modes are accurately visible. Release status names any inference approval or validation still open.

## P2-05 · Edit and decide a draft

- **Objective:** Save an edit or regenerate, review the source and record an approval or rejection for the exact wording.
- **Priority and dependencies:** P0. P2-04.
- **Expected modules:** `src/features/review/`, `src/app/review/`, review RPC and decision/audit migrations, integration and Chromium review tests.
- **Scope:** Revision compare-and-set, explicit review confirmation, draft text checks, approval/rejection, safe reasons, history and idempotent receipts.
- **Out of scope:** Sending, manual copy/export automation, multiple reviewer roles and reopening terminal decisions.
- **Acceptance:** A valid edit supersedes the old revision. Failed regeneration leaves the pending one. Approval and rejection each record a decision; concurrent actions produce one winner. Expired, mismatched or excluded revisions cannot be approved.
- **Required tests:** E-15/E-16/E-19/E-20, concurrent approval and reject, replay and stale edit, owner/RPC tests and visible approval plus rejection flows.
- **Decisions and skills:** D-12/D-15/D-16. Supabase Postgres best practices, domain modeling, web-design-guidelines.
- **Done:** Verify decision, draft state and audit entry together in a disposable DB, and review the supported transitions in the walkthrough.

## P2-06 · Inspect history, provider status and health

- **Objective:** An operator can find and understand past runs and review outcomes, and diagnose an unavailable component.
- **Priority and dependencies:** P0. P2-05.
- **Expected modules:** `src/app/history/`, `src/app/settings/`, `src/app/api/health/route.ts`, owned queries and structured event fields.
- **Scope:** Paged search/audit history, source and AI mode status, safe error hints and minimal readiness endpoint. Use actual stored counts and controlled fault inputs.
- **Out of scope:** Credential administration, live dashboard subscriptions, external logging services.
- **Acceptance:** Run and audit rows align with stored results and decisions, paging remains stable, settings shows availability without secrets, and health reports 200/503 with minimal body.
- **Required tests:** Keyset cursor and owner isolation, empty and failed histories, health on DB failure, response/log redaction, accessible settings and history navigation.
- **Decisions and skills:** D-10/D-11/D-13/D-16. Next.js, Supabase, verification.
- **Done:** Demonstrate successful and degraded status using a test DB; document safe support information.

The owner authorized the mandatory audit remediation for P2-06 against `36156b7`. See the [finding disposition](AI-DEVELOPMENT-LOG.md#p2-06-audit-finding-disposition) for the verified fixes and the gates before purge or real-model activation.

## P2-07 · Verify accessibility, retention and recovery

- **Objective:** The MVP can be exercised with keyboard and phone layouts, and it recovers safely from interruption, stale sources and expired data.
- **Priority and dependencies:** P0. P2-06.
- **Expected modules:** Signed-in app shell and feature routes, token tests, `tests/e2e/`, disposable DB maintenance command, QA and deployment docs.
- **Scope:** Reconcile supplied prototype when available. Test two themes and viewport sizes, focus and live states, retention/cascades, direct access boundaries and replay across restart. Implement and test count-only dry-run plus local expiry cleanup.
- **Out of scope:** Automated live polling or hosted public access, accessibility certification.
- **Acceptance:** Reach primary actions at 375 and 1440 CSS px with keyboard, with accurate synthetic labels, complete owned history and safe failure recovery. Expired content is inaccessible before purge and absent afterwards. No raw data or secrets in outputs.
- **Required tests:** Existing full matrix, integration expiry and tampered ownership cases, Playwright accessibility checks and manual keyboard/zoom review, safe retry and no-egress assertions.
- **Decisions and skills:** D-12/D-15/D-16/D-17. Verification, Supabase, web-design-guidelines, React best practices.
- **Done:** Record actual matrix and fixture evidence. Document any prototype or deployment blocker and return product behavior changes to the owner.

Owner authorization and verification state are tracked in [TASKS.md](../TASKS.md#phase-2) and the [development log](AI-DEVELOPMENT-LOG.md#p2-07-retention-accessibility-and-recovery).

## P2-08 · Rehearse and package submission

- **Objective:** Provide a clean runnable assessment, concise demo and write-up the developer can defend.
- **Priority and dependencies:** P0. P2-07 and owner review of delivery access. Collect model/live evidence if authorized.
- **Expected modules:** `README.md`, `HANDOFF.md`, `docs/DELIVERY.md`, local write-up and short recorded demonstration.
- **Scope:** Fresh-clone instructions with synthetic seed, ≤5-minute demo, one-page technical write-up, full history and a 30-minute rehearsal with a reversible change. Verify artifact links and source access.
- **Out of scope:** External submission, file sharing or deployment unless the owner authorizes it.
- **Acceptance:** Walk through search, one blocked conversation, draft review, approval/rejection and failure recovery. Explain design, detection, one-month improvements and observed model/Codex contributions or mistakes. Run the small change with a focused test.
- **Required tests:** Fresh install/build/migration reset/seed and primary Chromium flow, artifact opening, video duration and scope/account checks.
- **Decisions and skills:** D-04/D-08/D-11/D-14/D-17 and open P-04. Verification, handoff, PDF or document skill if used for actual submission material.
- **Done:** Owner receives reviewable artifacts, exact tested modes, known gaps and the verified submission instructions.

Local preparation authorization, artifact evidence and the open delivery-access dependency are recorded in [TASKS.md](../TASKS.md#phase-2) and [Delivery](DELIVERY.md).

## L2-01 · Verify and enable one live source

- **Objective:** Enable approved discovery through Bluesky and establish permission/test evidence for it.
- **Priority and dependencies:** Conditional P1. P2-03, P2-07, current platform permission, authorized credentials where required, data-handling and cost approval.
- **Expected modules:** `src/server/providers/`, provider registry/settings, deletion reconciliation, provider fixtures and [platform evidence](PLATFORM-RESEARCH.md).
- **Scope:** Bounded official search and date/language context, keyword/tag normalization, user-selected enabled source, allowed metadata and purge/revalidation. Keep fixture adapter selectable.
- **Out of scope:** X rollout, profile enrichment, production scale, access via undocumented endpoints.
- **Acceptance:** Documented scope matches the observed auth, paging, error and deletion behavior. Authorized keyword and hashtag smoke evidence recorded without source bodies or credentials. Every gate fails closed.
- **Required tests:** Mocked provider contract and concurrency, no-egress when disabled, removal cascade, and a separately authorized bounded live test.
- **Decisions and skills:** D-11/D-13/D-15/D-16. Research, verification, Supabase.
- **Done:** Owner and platform permission recorded, operational checks pass, and disabling config restores the synthetic-only workflow.

## P2-09 · Add an operational overview

- **Objective:** Present recent owned runs and review backlog counts.
- **Priority and dependencies:** P1. P2-06.
- **Expected modules:** `src/app/overview/`, owned aggregate queries, navigation and Chromium tests.
- **Scope:** Date and source filters, accurate runs and pending/approved/rejected counts and drill-through to existing pages.
- **Out of scope:** Estimates, funnel projections, conversion, comparisons across operators.
- **Acceptance:** Counts match database rows and change with filtering. Synthetic counts stay labeled. Empty data produces actual zero states.
- **Required tests:** Date/source filters and authorized sums, empty and responsive views.
- **Decisions and skills:** D-12/D-17. Supabase best practices, web-design-guidelines.
- **Done:** Verify counts against known seed and prove cross-owner data is excluded.

## P2-10 · Save and rerun search definitions

- **Objective:** Repeat an approved topic search without retyping it.
- **Priority and dependencies:** P2. P2-02.
- **Expected modules:** Saved-query migration and owned query forms under discovery/history, domain validation and tests.
- **Scope:** Label, normalized query, provider and click-to-run. Apply the existing start action and limits. Remove saved definitions through an explicit owner action.
- **Out of scope:** Scheduled execution, shared templates, CRM and notification delivery.
- **Acceptance:** Save, reopen, manually run and delete an owned configuration. Old definitions cannot activate revoked providers. A different account cannot access them.
- **Required tests:** CRUD ownership, query validation and replay contracts, browser save/rerun flow.
- **Decisions and skills:** D-10/D-11/D-12/D-13. Domain modeling, Supabase, verification.
- **Done:** Confirm the feature adds a reusable definition while retaining normal discovery protections.
