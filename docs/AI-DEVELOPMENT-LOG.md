# AI development log

Keep dated entries with the operator, authorized task, changes, decisions, verification commands and outcomes, and unresolved work. Record recoveries with the original failure and eventual outcome. Keep prompts, credentials, private source content, and real personal data out of the log.

## December 4, 2026 · Codex · Phase 0

### Starting evidence

- SIGNAL was an empty directory. The initial Git commands reported that the directory was outside a repository.
- Node.js 22.23.5 and npm 10.9.9 were installed on the host.
- The local search found an assessment for a separate project. The original assessment brief, supporting documents, and design prototype were missing from the checked paths. [Requirements](REQUIREMENTS.md)

### Changes and judgment

- Chose a hand-written Next.js App Router scaffold to keep the runtime and tooling easy to explain. Added the theme and smoke tests, and deferred application flows until the source review.
- Recorded the Phase 0 boundary, architecture choices, and later proposals in [DECISIONS.md](../DECISIONS.md). Captured relevant skill availability and actual usage in [SKILLS.md](SKILLS.md).
- The sandbox blocked direct registry DNS. Public npm metadata and package downloads used approved network access. The initial ESLint 9 install reported end of life. The bundled Next.js ESLint configuration produced peer conflicts under ESLint 10. Switched to the standalone Next.js, TypeScript, and React Hooks lint configurations on ESLint 10. [Next.js ESLint guidance](https://nextjs.org/docs/app/api-reference/config/eslint#using-the-plugin-directly)
- Configured the package for ESM after Vitest reported a Vite config-loader warning. Set `allowJs` explicitly so Next.js preserves the strict TypeScript project configuration.
- The default Turbopack build failed when its CSS worker tried to bind a port, including after retrying with approved local access. A standalone Node loopback probe succeeded with that access. Set the development and production scripts to use Next.js's bundled Webpack. The production build then completed in the restricted workspace. [Next.js CLI flags](https://nextjs.org/docs/app/api-reference/cli/next#next-build-options)

### Verification

Local runs used macOS arm64, Node.js 22.23.5, and npm 10.9.9. [Reproducible commands](TESTING.md)

| Check                  | Observed result                                                                                                                                                                                        |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Dependency install     | `npm ci --offline --no-audit --no-fund` exited successfully and installed 228 packages using the populated public npm cache.                                                                           |
| TypeScript             | `npm run typecheck` generated Next.js route types and completed `tsc --noEmit`.                                                                                                                        |
| Lint                   | `npm run lint` passed with zero warnings.                                                                                                                                                              |
| Format                 | `npm run format:check` passed after formatting the TypeScript config.                                                                                                                                  |
| Unit tests             | `npm test` passed 20 tests in one file, covering contrast in both themes.                                                                                                                              |
| Production build       | `npm run build` passed with Webpack and prerendered `/` and `/_not-found`.                                                                                                                             |
| Browser tests          | `npm run test:e2e` passed two tests against the production server using cached Chromium revision 1255 and approved loopback access. Both renders were visually inspected.                              |
| CI configuration       | The workflow YAML parsed locally. PR and main triggers, read-only contents permission, and full action SHA pins were checked. Hosted execution awaits an authorized repository.                        |
| Git and private inputs | Git initialized on `main` with approved metadata access. Ignore checks covered local environment files, private inputs, key files, browser auth, and test output. `.env.example` is eligible to track. |

### Open work

Obtain the official assessment and prototype. Reconcile the open product and platform questions with the owner before implementing a product workflow. [Tasks](../TASKS.md)

## December 4, 2026 · Codex · Phase 1

### Evidence and scope

- Initial `git status --short --branch` showed a clean `main` with foundation commit `8d3a12f`. The commit message contained no AI attribution trailers. The authorized GitHub repository was public and advertised no branches or tags before publication.
- The previous filesystem pass had missed the original assessment. This session located the original email and two PDFs in the authorized mailbox. Reviewed extracted assignment pages 1–2 and supporting deck pages 1–8. The extraction supports requirements and context. Prototype layouts were unavailable. Confirmed the email's explicit December 12 date, the seven-day wording and the unanswered clarification questions.
- Checked official search docs and use conditions for Bluesky, Reddit, X, YouTube, LinkedIn, Facebook and Instagram. An outdated Bluesky source path returned 404. The current official repository tree and both search lexicons established the paging and tag semantics. Direct Meta Platform Terms retrieval supplied processing, sharing and deletion conditions after the web reader could not open them. API credentials and live tests were outside Phase 1 scope.
- Proposed synthetic-first delivery, owner-only Postgres access, explicit retry/idempotency, structured AI and decision history. The owner still decides real data, model and hosted use. [Decisions](../DECISIONS.md) · [Skills](SKILLS.md)

### Changes

- Updated root instructions, requirements, glossary, decisions, task and handoff records.
- Added domain, API and backlog specifications. Expanded architecture, database, AI processing, provider evidence, UX/page specifications, security, privacy, testing, deployment and delivery guidance.
- Defined 24 synthetic evaluation cases and operational limits. The new cases specify expected results for Phase 2. No evaluation performance is claimed in this phase.

### Verification

| Command or check              | Observed result                                                                                                                                                                                                                                                             |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm ci --offline --no-audit` | Cache miss for a pinned package.                                                                                                                                                                                                                                            |
| `npm ci --no-audit --no-fund` | Registry-backed clean install succeeded with 228 packages.                                                                                                                                                                                                                  |
| `npm run typecheck`           | Next.js route generation and TypeScript passed.                                                                                                                                                                                                                             |
| `npm run lint`                | Passed at zero warnings.                                                                                                                                                                                                                                                    |
| `npm run format:check`        | Passed at the foundation baseline and on the Phase 1 documentation.                                                                                                                                                                                                         |
| `npm test`                    | 20 foundation tests passed in one suite.                                                                                                                                                                                                                                    |
| `npm run build`               | Webpack production build passed and prerendered the existing root route.                                                                                                                                                                                                    |
| `npm run test:e2e`            | Two cached-Chromium tests passed on the built loopback app at desktop/light and mobile/dark sizes.                                                                                                                                                                          |
| Local tool feasibility        | `docker version` confirmed client and engine 29.9.3. Installed Supabase CLI failed signature verification. A verified v2.105.0 executable also exited 137. An isolated checksum-verified v3.5.0 ran `--version` and `db --help`. No database was started.                   |
| Phase 1 document review       | A temporary Python check validated 147 local links, 15 requirement mappings, 11 dependency-ordered tickets, seven provider reviews and 24 evaluation cases. Extracted TypeScript contracts passed strict `tsc --noEmit`. The changed set consists of project documentation. |

Next ticket is [P2-01](BACKLOG.md#p2-01--sign-in-and-persist-a-synthetic-run) after owner authorization. Track the prototype, permitted provider use, model choice and submission environment as unresolved. [Handoff](../HANDOFF.md)

## December 4, 2026 · Codex · Project skill installation

- Ran `npx --yes skills@latest add nidhinjs/prompt-master --skill prompt-master -a codex -a claude-code --yes` in SIGNAL. The initial run hit a registry DNS restriction. The retry with approved network and filesystem access installed the skill and wrote `skills-lock.json`.
- Ran `list -a codex -a claude-code` through the cached Skills CLI 1.10.1. It reported both agents for the project install. Verified the shared `SKILL.md` for version 1.8.2, the Claude Code symlink, the supporting files and the lockfile metadata. [Project-local installation](SKILLS.md#project-local-installation)
- `npm run format:check` initially flagged four upstream Markdown files and passed after adding a targeted `.prettierignore` entry to preserve the installed bundle's formatting. `git diff --check` passed.
- The next implementation ticket is [P2-01](BACKLOG.md#p2-01--sign-in-and-persist-a-synthetic-run) after owner authorization.

## December 4, 2026 · Codex · Prompt Engineering Protocol

- `git status --short --branch` and `git log -5 --oneline` showed `main` at `0215afe` (Phase 1), following `8d3a12f` (Phase 0), with the skill installation already in the working tree. The prototype and separate product specification remain pending under T-02. [Tasks](../TASKS.md)
- Updated `AGENTS.md`, `HANDOFF.md`, `TASKS.md` and `docs/SKILLS.md`. Verified the `@AGENTS.md` import in `CLAUDE.md` and that both skill paths resolve to the same `SKILL.md`. The active Codex session exposed `prompt-master` 1.8.2. The cached Skills CLI 1.10.1 command `skills list -a codex -a claude-code` listed both targets. Claude Code 2.1.336 advertised `/prompt-master` in local stream-JSON initialization with a temporary profile and a loopback endpoint. The initialization sent no model prompt.
- Read the installed Codex guidance and its OpenAI task brief. The saved P2-01 prompt asks the implementation session to add an explicit command for the local integration tests because the current Vitest configuration selects unit tests. The next action after owner authorization is to verify Docker and a working Supabase CLI for the disposable local stack. [P2-01 Codex prompt](prompts/phase-2/p2-01-codex.md) · [Handoff](../HANDOFF.md)
- `npm run format:check` and `git diff --check` passed. A local check resolved 70 Markdown links, the shared instruction import and the specifications cited in the prompt. The comparison with `HEAD` found no changes to the product specifications, foundation code or test configuration. The local database runtime and P2-01 acceptance checks belong to implementation.

## December 4–5, 2026 · Codex · Database and Discovery

### Scope and implementation

- The owner authorized the database and discovery slice. Implemented P2-01 and P2-02 in dependency order. Kept the existing smoke route and design tokens and linked the new provisional Discovery pages from the root. [Backlog](BACKLOG.md) · [Handoff](../HANDOFF.md)
- Added two owner-scoped migrations, explicit RLS and column grants, typed Data API access, transactional reserve and finalize functions, persisted source versions and membership ordering, and minimal audit receipts. A run can be replayed by its operation key. A separate retry links to the earlier run.
- Added bounded synthetic discovery, Unicode keyword and hashtag matching, normalization, stable-ID deduplication, and safe status and failure handling. The provider registry enables synthetic data. Written live usage permission and scoped test access were absent from the source register. L2-01 also depends on P2-03 and P2-07. [Platform activation gate](PLATFORM-RESEARCH.md#activation-gate)
- Pinned `@supabase/ssr`, `@supabase/supabase-js`, `zod`, and `server-only` for cookie sessions, typed persistence, input decoding and elevated module isolation. Generated the database types from the migrated local schema.

### Tooling and review evidence

- `docker version` required sandbox approval to access the local socket. The installed Supabase CLI 2.105.0 was killed on both version and help calls. Downloaded the official v3.5.0 Darwin arm64 release and verified the published SHA-256 before executing it from a temporary directory.
- The initial Docker stack replayed both migrations. Docker Desktop published wildcard ports despite the documented loopback network, and the managed Docker proxy also listened on wildcard addresses. Stopped both empty Docker stacks and used `supabase start --stack signal-loopback --runtime native --eager`. `lsof` confirmed the API and database listeners on `127.0.0.1:55321` and `127.0.0.1:55322` before seeding. No shared or hosted database was targeted. [Local setup](DEPLOYMENT.md#local-supabase-for-discovery)
- Test-first validation and provider checks initially failed because their modules were absent, then passed through the public workflow seams. Early Chromium assertions matched Next.js's route announcer and expected singular wording for the duplicate counter. Scoped the validation locator and corrected the displayed pluralization. The independent restart check scoped its expired-state locator to the run status when the retry form was also present.
- Reviewed the changed files against repository standards and separately against ticket acceptance. Read status before fetching completed memberships to avoid mixing an in-progress run with results from a later transaction. Checked that all write RPCs are invoker-mode and unavailable to authenticated browser roles. Verified only server code uses the elevated key.

### Skills applied

- AI Hero `implement`, `tdd`, `codebase-design`, `code-review`, and `handoff`. Used the local backlog, public-domain and adapter tests, a sequential standards and specification review, and the repository handoff.
- `supabase:supabase` and `supabase:supabase-postgres-best-practices`. Applied local CLI recovery, explicit grants, owner RLS, scoped foreign keys, indexed history and short owner-locked transactions.
- `vercel-plugin:nextjs`, `vercel-plugin:routing-middleware`, `vercel:react-best-practices`, `web-design-guidelines`, and `vercel:verification`. Applied App Router session handling, server-rendered reads, form and navigation accessibility, and the production browser-to-database check.
- `task-observer`. Recorded the difference between the CLI's advertised endpoint and the host's actual listening address, and preserved the verified setup in this log. Remained within the project handoff workflow.

### Verification

| Command or check                                                                           | Observed result                                                                                                                                                                                                                                                                  |
| ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm ci --offline --no-audit --no-fund`                                                    | Passed. Installed 244 packages with Node.js 22.23.5 and npm 10.9.9.                                                                                                                                                                                                              |
| `supabase db reset --no-seed` on the fresh disposable Docker stack                         | Passed. The preflight found zero users and discovery runs. Both migrations replayed.                                                                                                                                                                                             |
| Native stack start and `supabase migration list --stack signal-loopback`                   | Passed. PostgreSQL 17 applied the discovery migrations using CLI versions `20261204224538` and `20261204224620`.                                                                                                                                                                 |
| `npm run seed:local` twice                                                                 | Passed. Both synthetic operator sign-ins verified and the second call reused their credentials.                                                                                                                                                                                  |
| `supabase db advisors --stack signal-loopback --fail-on warn`                              | Passed. Reported zero warning-or-higher issues.                                                                                                                                                                                                                                  |
| `supabase gen types --stack signal-loopback --schema public`                               | Passed. Formatted output matched the persistence type file.                                                                                                                                                                                                                      |
| `npm run typecheck`, `npm run lint` and `npm run format:check`                             | Passed.                                                                                                                                                                                                                                                                          |
| `npm test`                                                                                 | Passed. 35 unit tests across theme, discovery input and provider behavior.                                                                                                                                                                                                       |
| `npm run test:integration`                                                                 | Passed. Seven local Supabase tests covering authorization, replay, concurrency, source versioning, source expiry, failure and retry, rollback, late completion, and quotas.                                                                                                      |
| `npm run build`                                                                            | Passed. Webpack produced the static foundation route and dynamic private routes. A build with the Supabase environment values cleared also passed.                                                                                                                               |
| `npm run test:e2e -- --project=chromium`                                                   | Passed. Two foundation tests and the Discovery journey covered sign-in, validation, source attribution, sort and filter, empty results, history, a fresh session and two-user isolation.                                                                                         |
| `NEXT_TELEMETRY_DISABLED=1 node --env-file=.env.local .local/verify-discovery-restart.mjs` | Passed. On loopback port 3110, stopped the first production process, started a new one, signed in from a fresh Chromium context and reopened the same three sources. An expired run displayed a linked retry that completed. The temporary operator was removed after the check. |
| `git diff --check` and changed-file scan                                                   | Passed on 49 changed files. Verified 86 local documentation links. The change set excludes local credentials, private inputs, test artifacts and build output.                                                                                                                   |

The browser restart driver measured click-to-render time for three searches for `term #lifeinsurance` on the local production build. Durations were 102, 119 and 210 ms. The median was 119 ms and the nearest-rank p95 was 210 ms for this small sample. Each run stored three results and recorded one duplicate.

### Changed files

- Setup and dependencies. `.env.example`, `package.json`, `package-lock.json`, `scripts/seed-local.mjs`.
- Database. `supabase/.gitignore`, `supabase/config.jsonc`, `supabase/supabase.lock`, `supabase/migrations/20261204_001_discovery_runs.sql`, `supabase/migrations/20261204_002_discovery_results.sql`.
- Domain and workflow. `src/domain/discovery.ts`, `src/domain/discovery-input.ts`, `src/domain/provider.ts`, `src/features/discovery/collect-results.ts`, `src/features/discovery/read-options.ts`, `src/features/discovery/start-discovery.ts`.
- Auth, persistence and provider. `src/proxy.ts`, `src/server/auth/config.ts`, `src/server/auth/session.ts`, `src/server/persistence/database.types.ts`, `src/server/persistence/discovery.ts`, `src/server/providers/synthetic.ts`.
- App. `src/app/page.tsx`, `src/app/globals.css`, `src/app/_components/feedback.tsx`, `src/app/_components/run-display.tsx`, `src/app/_components/workspace.tsx`, `src/app/discovery/actions.ts`, `src/app/discovery/page.tsx`, `src/app/discovery/search-form.tsx`, `src/app/discovery/[runId]/page.tsx`, `src/app/discovery/[runId]/progress.tsx`, `src/app/history/page.tsx`, `src/app/sign-in/actions.ts`, `src/app/sign-in/form.tsx`, `src/app/sign-in/page.tsx`, `src/app/sign-in/return-path.ts`.
- Tests. `vitest.integration.config.ts`, `tests/unit/discovery-input.test.ts`, `tests/unit/discovery-provider.test.ts`, `tests/integration/discovery.test.ts`, `tests/e2e/discovery.spec.ts`.
- Documentation. `README.md`, `TASKS.md`, `HANDOFF.md`, `DECISIONS.md`, `docs/DATABASE.md`, `docs/DEPLOYMENT.md`, `docs/TESTING.md`, `docs/AI-DEVELOPMENT-LOG.md`.

### Checkpoint and next action

The final implementation diff is local and unstaged on `main`, whose HEAD is `d9be046` (Integrate Prompt Master Workflow). The initial Prompt Master changes were present in that separate commit by final review. The native SIGNAL stack remains available on loopback with the two seeded synthetic operators.

P2-03 is the next backlog ticket. Start with deterministic eligibility screening and fixture tests E-01 through E-14 for the current source version at the next owner-authorized checkpoint. The live provider, separate prototype, model boundary and hosted access gates remain open. [Tasks](../TASKS.md) · [P2-03](BACKLOG.md#p2-03--assess-and-explain-eligibility)

## December 5, 2026 · Codex · Migration filenames

- Renamed the two SQL files to `20261204_001_discovery_runs.sql` and `20261204_002_discovery_results.sql`. `shasum -a 256` matched before and after both renames.
- Verified with a temporary migration list that raw Supabase assigns both requested filenames version `20261204`. Added `npm run db:migrate` to stage unique CLI-only versions and retain both previously applied migration IDs. Updated the repository instructions, deployment setup, task tracking and handoff. [Decision D-20](../DECISIONS.md#database-and-discovery-implementation-decisions)
- `npm run db:migrate` applied both files in order on a separate, fresh native stack on loopback. `npm run db:migrate -- --list` showed both versions applied. Stopped the verification stack after the check.
- On the original fixture stack, the list matched and `npm run db:migrate` reported zero new migrations. `npm run test:integration` passed all seven tests against the original stack.

## December 5, 2026 · Codex · P2-03 eligibility

### Scope and evidence

- Verified P2-01 and P2-02 in the task tracker and preserved the previously verified discovery changes in local commit `46ee145`. Used the P2-03 ticket and the current AI, evidence and authorization specifications to prepare the Codex execution brief. [P2-03 brief](prompts/phase-2/p2-03-codex.md)
- Read the original assessment email again. It names December 12, 2026 for hand-in and also describes seven days from December 4. The message gives a calendar date with no cutoff time or time zone. The project keeps December 9 as its internal target and December 10–11 as grace. [Delivery record](DELIVERY.md)
- Implemented `eligibility-v1`, the synthetic fixture adapter, the owner-visible assessment transaction and the conversation detail panel. Explicit fixture questions store literal UTF-16 ranges. Ambiguity, education, unrelated text and life events stay view-only. Vulnerability, minor contexts and unsafe instructions are excluded before the adapter runs. Unfamiliar questions stay view-only in the fixture mode. [Decision D-21](../DECISIONS.md#eligibility-implementation-decision)
- Added owner and run membership checks, current source and policy binding, replay receipts, atomic audit writes and a trigger that scrubs obsolete evidence. The browser reenables assessment when a newer source version becomes current. Added fictional examples for the browser demo.
- Codex wrote the E-01–E-14 tests before the policy modules existed. The first run failed on the missing module and the implemented suite passed. The first type check widened the risk-reason array to strings. Corrected the mapping to return the closed reason literals, then verified the real Data API and Chromium action.

### Skills applied

- Project-local `prompt-master` for the reusable Codex execution brief.
- AI Hero `implement`, `tdd`, `domain-modeling`, and `codebase-design` for the domain vocabulary, test-first policy, small adapter interfaces and implementation review.
- Supabase and Supabase Postgres best practices for the additive migration, explicit grants, RLS, scoped keys and overlap with discovery transactions.
- Next.js App Router and production verification guidance for the existing detail route, explicit server action and Chromium checks. Used `task-observer` to capture the test-first and tooling evidence in the shared project log.

### Verification

| Command or check                                                             | Observed result                                                                                                                                                                                        |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `npm run db:migrate` and `npm run db:migrate -- --list`                      | P2-03 applied to the existing SIGNAL loopback database. All three migrations applied in order on a separate fresh native stack, which was stopped after verification.                                  |
| `supabase gen types --stack signal-loopback --schema public`                 | Regenerated the typed schema from the migrated database.                                                                                                                                               |
| `supabase db advisors --stack signal-loopback --fail-on warn`                | Passed with zero warning-or-higher issues.                                                                                                                                                             |
| `npm test`                                                                   | 54 passed, including 19 assessment and evidence cases.                                                                                                                                                 |
| `npm run test:integration`                                                   | 11 passed. The four assessment integration tests cover replay and audit, cross-owner and membership denial, forged or expired sources, evidence scrubbing, fabricated evidence and concurrent changes. |
| `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run build` | Passed.                                                                                                                                                                                                |
| `npm run test:e2e -- --project=chromium`                                     | Four passed. The assessment journey verified all three outcomes, grounded evidence after reload and the exclusion filter.                                                                              |
| `git diff --check` and staged-file scan                                      | Passed. Checked the change set for secrets, personal records, generated output and unrelated changes.                                                                                                  |

### Changed files

- Policy and workflow. `src/domain/assessment.ts`, `src/domain/discovery.ts`, `src/domain/provider.ts`, `src/features/assessment/assess-conversation.ts`, `src/features/discovery/read-options.ts`, `src/server/ai/fixture-assessment.ts`, `src/server/providers/synthetic.ts`.
- Database and persistence. `supabase/migrations/20261205_001_assessment_eligibility.sql`, `src/server/persistence/assessment.ts`, `src/server/persistence/database.types.ts`, `src/server/persistence/discovery.ts`.
- Operator UI. `src/app/discovery/actions.ts`, `src/app/discovery/[runId]/page.tsx`, `src/app/discovery/[runId]/assessment-form.tsx`, `src/app/discovery/[runId]/assessment-panel.tsx`.
- Tests. `tests/unit/assessment.test.ts`, `tests/integration/assessment.test.ts`, `tests/integration/local-operators.ts`, `tests/integration/discovery.test.ts`, `tests/e2e/discovery.spec.ts`.
- Project memory. `TASKS.md`, `HANDOFF.md`, `DECISIONS.md`, `docs/AI-DEVELOPMENT-LOG.md`, `docs/AI-PROCESSING.md`, `docs/API.md`, `docs/DATABASE.md`, `docs/DELIVERY.md`, `docs/TESTING.md`, `docs/prompts/phase-2/p2-03-codex.md`.

### Checkpoint and next action

P2-03 is complete. The next authorized ticket can begin with P2-04 tests for the fixture draft contract and mandatory current eligible assessment. Real inference, live Bluesky, hosted access and the separate prototype and product specification remain open. [Handoff](../HANDOFF.md)

## December 5, 2026 · Codex · Roadmap and Backlog Synchronization Protocol

- Added the synchronization protocol to the shared [agent instructions](../AGENTS.md#roadmap-and-backlog-synchronization-protocol) and aligned `TASKS.md`, `HANDOFF.md`, `docs/BACKLOG.md`, `docs/README.md` and `docs/DELIVERY.md`. The backlog defines tickets, the tracker records completion evidence, the handoff identifies the next ticket, and the delivery schedule allocates time.
- Used the shared Prompt Master skill to revise the briefs for [P2-01](prompts/phase-2/p2-01-codex.md) and [P2-03](prompts/phase-2/p2-03-codex.md). The backlog introduction still directed agents to P2-01, and the P2-01 brief still assumed Docker, the old reset command and no integration test command. Both briefs now flag their completed status and reconcile the current checkout and authorization in the copyable prompt. Updated the [workflow](SKILLS.md#prompt-engineering-workflow) to carry these checks forward.
- `npm run format:check` and `git diff --check` passed. A local documentation audit compared all 11 implementation ticket definitions and the dependency table with `git show HEAD:docs/BACKLOG.md`, checked the eight Phase 1 tracker entries and Phase 2 completion states, and verified local Markdown links and anchors. It also resolved the `CLAUDE.md` import to `AGENTS.md`, resolved both Prompt Master paths to the same skill and checked both saved briefs. Verification covered the documentation changes.
- `git status --short --branch` showed `main` ahead of its local `origin/main` reference by two commits. The implementation checkpoint is `0d9e5cc`, following `46ee145`. This documentation update is local and unstaged. [Current state, open gates and next action](../HANDOFF.md)

## December 5, 2026 · Codex · P2-04 fixture draft generation

- The owner authorized P2-04 in fixture mode. Codex added `draft-v1` and `draft-policy-v1`, an offline adapter with three fixed question-and-reply pairs, and a typed action that verifies ownership, current eligibility and literal evidence. Discovery opens the pending draft in Review, which shows the fixture label, the source and its evidence. The next ticket is P2-05 when authorized. [Handoff](../HANDOFF.md#next-implementation-action)
- The migration adds service-only execution receipts and owner-readable pending drafts. Short owner-scoped transactions cap attempts, recover expired leases, recheck the source before finalization and write draft, receipt and audit atomically. A source change or withholding clears retired text. Browser replay is distinct from a deliberate retry after a terminal failure. [Decision D-22](../DECISIONS.md#fixture-draft-implementation-decision) · [Database](DATABASE.md#atomic-operations)
- Applied TDD and codebase-design to the draft workflow, Supabase and Supabase Postgres best practices to grants and transactions, and React review and full-flow verification guidance to Discovery and Review. Captured workflow observations in this project log. The draft unit suite first failed on the missing workflow module. Type checking caught optional URL parameter fields and a test using a Promise API outside the configured library target. Corrected both within the existing TypeScript configuration.

| Command or check                                                                                                               | Observed result                                                                                                                                                                                                                                                                                                                                   |
| ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run db:migrate` and `npm run db:migrate -- --list`                                                                        | Applied `20261205_002_fixture_drafts.sql` to the existing `signal-loopback` stack. All four migrations also applied in order on a fresh stack using separate loopback ports. Stopped the disposable stacks after verification. The pinned CLI v3.5.0 worked with telemetry and update checks disabled. The default CLI still exited on this host. |
| `supabase gen types --stack signal-loopback --schema public` and `supabase db advisors --stack signal-loopback --fail-on warn` | Regenerated and formatted the repository's schema types. Advisors returned zero issues.                                                                                                                                                                                                                                                           |
| `npm test`                                                                                                                     | 74 passed. The 20 new cases cover grounded output, missing evidence, unsafe text, strict output parsing, no fixture egress, disabled adapters and timeout.                                                                                                                                                                                        |
| `npm run test:integration`                                                                                                     | 17 passed. Six new cases verify owned reads, denied client mutations, atomic receipts, replay and retry, concurrency, withdrawal and scrubbing, expired leases, and the per-run and UTC-day caps at zero external spend.                                                                                                                          |
| `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run build`, and `git diff --check`                           | Passed with the existing Node.js version and lockfile. The production build includes the dynamic `/review` route.                                                                                                                                                                                                                                 |
| `npm run test:e2e -- --project=chromium`                                                                                       | Four passed. The signed-in draft path generated one pending revision, reopened it after reload and fresh sign-in, showed eligibility evidence, and denied access to a second operator.                                                                                                                                                            |

Changed files include the draft contract and eligibility evidence gate under `src/domain/`, the workflow and review options under `src/features/`, the fixture adapter and typed persistence under `src/server/`, Discovery and Review under `src/app/`, and the Review proxy and sign-in return path. Added the fixture-draft migration and unit and integration suites, and extended the signed-in browser test. Updated the task tracker, handoff, decisions, AI processing, application contracts, database and testing records.

The working tree contains local unstaged P2-04 changes on `main` at `8d07e26`, matching the local `origin/main` reference. Verification covers fixture generation. Real-model verification awaits approval, and evidence of real inference or measured external usage remains open. [Testing](TESTING.md#p2-04-fixture-draft-checkpoint)

## December 5, 2026 · Codex · P2-05 fixture draft review

- The owner authorized P2-05 and a Git checkpoint and push. The starting working tree was clean on `main` at `90d764cc27eedbebf992b5b53d1dd18409d3dc57`. `git ls-remote --exit-code origin refs/heads/main` confirmed the same remote hash. Reviewed the P2-04 acceptance evidence and reran its 17 integration tests before changing the workflow. Real inference remains gated. [Backlog](BACKLOG.md#p2-05--edit-and-decide-a-draft)
- Codex added the typed review workflow, revision lineage, source-bound fixture regeneration, owner-scoped decision history and replayable review receipts. The UI retains unsaved wording across a stale-tab refresh and requires a saved-revision attestation before approval. Applied TDD, codebase-design, Supabase and its PostgreSQL guidance, and full-flow verification. [Decision D-23](../DECISIONS.md#draft-review-implementation-decision)
- The first red run failed on the missing review workflow. A second red test exposed the missing regeneration entry point. Two initial Chromium assertions matched both saved text and the editor, or both the form alert and the route announcer. Scoped the assertions to the relevant controls and reran the full browser suite.

| Command or check                                                                                                                                                                  | Observed result                                                                                                                                                                                                                                                                               |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm test`                                                                                                                                                                        | 85 passed, including 11 review cases for normalized edits, unsafe text, attestation, stale revisions and failed regeneration.                                                                                                                                                                 |
| `npm run test:integration`                                                                                                                                                        | 23 passed on the development loopback stack. The same 23 passed on a separate disposable DB started on alternate loopback ports. Checked E-15/E-16/E-19/E-20, successful and failed replacements, replay, owner isolation, immutable decisions, one concurrent winner and atomic audit state. |
| `npm run db:migrate`, `npm run db:migrate -- --list`, `supabase gen types --stack signal-loopback --schema public`, `supabase db advisors --stack signal-loopback --fail-on warn` | The P2-05 migration applied to the existing local stack. All five migrations applied in order on fresh local stacks. Regenerated schema types. Advisors found zero issues. The disposable stacks were stopped after verification.                                                             |
| `npm run test:e2e -- --project=chromium`                                                                                                                                          | Five passed. The review journey preserved unsaved text after a two-tab conflict, approved the exact edited revision, reopened its predecessor, and rejected a regenerated draft with a listed reason.                                                                                         |
| `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run build`, `git diff --check`                                                                                  | Passed.                                                                                                                                                                                                                                                                                       |

Changed the draft domain and review features, the typed persistence adapter and schema, the Discovery draft link, the Review page and forms, and the shared form decoder. Added `20261205_003_review_decisions.sql` and unit coverage, extended the database and browser suites, and updated the tracker, decisions, handoff, contracts and verification records. The P2-05 checkpoint is the `main` commit containing this entry. The implementation uses the fixture adapter, with semantic accuracy still part of human review. [Next ticket](../HANDOFF.md#next-implementation-action)
