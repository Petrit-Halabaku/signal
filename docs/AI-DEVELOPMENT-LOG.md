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
- Read the installed Codex guidance and its OpenAI task brief. The saved P2-01 prompt asks the implementation session to add an explicit command for the local integration tests because the current Vitest configuration selects unit tests. The next action after owner authorization is to verify Docker and a working Supabase CLI for the disposable local stack. [P2-01 Codex prompt](https://github.com/Petrit-Halabaku/signal/blob/75b26f0/docs/prompts/phase-2/p2-01-codex.md) · [Handoff](../HANDOFF.md)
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

- Verified P2-01 and P2-02 in the task tracker and preserved the previously verified discovery changes in local commit `46ee145`. Used the P2-03 ticket and the current AI, evidence and authorization specifications to prepare the Codex execution brief. [P2-03 brief](https://github.com/Petrit-Halabaku/signal/blob/75b26f0/docs/prompts/phase-2/p2-03-codex.md)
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
- Used the shared Prompt Master skill to revise the briefs for [P2-01](https://github.com/Petrit-Halabaku/signal/blob/75b26f0/docs/prompts/phase-2/p2-01-codex.md) and [P2-03](https://github.com/Petrit-Halabaku/signal/blob/75b26f0/docs/prompts/phase-2/p2-03-codex.md). The backlog introduction still directed agents to P2-01, and the P2-01 brief still assumed Docker, the old reset command and no integration test command. Both briefs now flag their completed status and reconcile the current checkout and authorization in the copyable prompt. Updated the [workflow](SKILLS.md#prompt-engineering-workflow) to carry these checks forward.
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

## P2-06 audit finding disposition

The owner authorized a conditional go against `be5767ade0fdcf7b01d11da27406f46ac2ad8aa9`. Before work, local and remote `main` matched that commit and the working tree was clean. The authorization supplied the independent audit findings summarized below. P2-04 and P2-05 remain accepted in fixture mode. P2-06 retains its canonical P2-05 dependency and acceptance criteria. The mandatory remediation is part of this checkpoint. Real-model activation is prohibited under this authorization.

| Finding | Disposition                                                                                                                                                                                                                                                                                 |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M2      | Addressed for source-triggered withdrawals. The pending-to-withdrawn transition and `draft.withdrawn` receipt share the same transaction. Repeated source updates create no additional event. Historical revisions have retired bodies scrubbed while their terminal state is preserved.    |
| L2      | Addressed. Discovery, assessment, draft and review emit `CONFLICT` or `STALE_SOURCE` with the safe request reference. The failure response and log use closed codes and safe messages.                                                                                                      |
| L3      | Addressed. Historic stored counts come from the run. Current availability is scoped to the operator under RLS and requires visible source text.                                                                                                                                             |
| L4      | Reproduced in the prior finalizer and addressed prospectively. The conditional upsert skips expired identities and the new counter records each distinct skip. Older runs have an unknown skip count. E-22 verifies disabled providers make no adapter calls and create no false empty run. |
| L7      | Addressed. The two generic approval assertions now require `NOT_FOUND` for the invisible withdrawn or expired drafts, with separate persisted-state and exclusion assertions.                                                                                                               |
| M1      | Open. Deterministic lint has a current weakness on operator-entered wording, including risky paraphrases. Human review remains necessary. Strengthen validation and add risky-paraphrase fixtures before real-model activation.                                                             |
| L1      | Open before P2-07 purge. Preserve audit relationships to drafts and related entities before deleting their rows.                                                                                                                                                                            |
| L5      | Open before P2-07 purge and before real-model activation. Preserve execution, attempt and spending evidence independently of parent draft deletion.                                                                                                                                         |
| L6      | Open before real-model activation. Generalize fixture-specific validation and approval constraints under a separate authorization.                                                                                                                                                          |

Receipts are prospective. The wall clock alone hides an expired source under RLS and does not perform a draft state transition. Historical body scrubbing does not create a separate event, and this checkpoint does not backfill prior withdrawals. The purge work must resolve L1 and L5 before deletion. [Decision D-24](../DECISIONS.md#operations-and-audit-decision)

### December 5, 2026 · Codex verification

| Check                                                                                                              | Result                                                                                                                                                                                                                                                                                                                                         |
| ------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm test`                                                                                                         | 91 passed. Covers filtered cursor validation, safe logging, fixture readiness and exact degraded responses.                                                                                                                                                                                                                                    |
| `npm run test:integration`                                                                                         | 25 passed against the development stack and again against a fresh disposable loopback database. Covers tied audit timestamps, paging, owner and anonymous access, failed history, stale and expired sources, deduplicated withdrawal receipts, review concurrency, and response/log redaction. The fresh stack was stopped after verification. |
| `npm run db:migrate`, `npm run db:migrate -- --list`, `supabase gen types --stack signal-loopback --schema public` | Applied the forward-only migration on the existing stack and all six migrations on a fresh stack. Regenerated the schema types.                                                                                                                                                                                                                |
| `supabase db advisors --stack signal-loopback --fail-on warn`                                                      | Zero issues.                                                                                                                                                                                                                                                                                                                                   |
| `npm run test:e2e -- --project=chromium`                                                                           | Six passed. Checked authenticated Settings, keyboard navigation into audit, older-event paging, historical counts, unauthenticated 200 and the existing discovery and review flows.                                                                                                                                                            |
| Production server fault check                                                                                      | Started an isolated loopback app with an unavailable local DB URL. `GET /api/health` returned 503, `Cache-Control: no-store` and exactly `{"status":"degraded"}`.                                                                                                                                                                              |
| `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run build`, `git diff --check`                   | Passed. The initial History implementation constructed JSX inside a data-fetch try/catch. Moved rendering outside the error handling to satisfy the existing lint rule.                                                                                                                                                                        |

Codex used test-first workflow coverage and the established Supabase RLS and verification guidance. The checked-in fixture path remains offline. The P2-06 checkpoint is the commit containing this entry on `main`. P2-07 remains queued for separate owner authorization. [Handoff](../HANDOFF.md#next-implementation-action)

### Changed files

- App and routes. `src/app/_components/workspace.tsx`, `src/app/api/health/route.ts`, `src/app/discovery/[runId]/page.tsx`, `src/app/history/page.tsx`, `src/app/settings/page.tsx`, `src/app/sign-in/return-path.ts`, `src/proxy.ts`.
- Domain and workflows. `src/domain/discovery.ts`, `src/features/assessment/assess-conversation.ts`, `src/features/discovery/read-options.ts`, `src/features/discovery/start-discovery.ts`, `src/features/log-conflict.ts`, `src/features/operations.ts`, `src/features/review/generate-draft.ts`, `src/features/review/review-draft.ts`.
- Database and reads. `src/server/persistence/audit.ts`, `src/server/persistence/database.types.ts`, `src/server/persistence/discovery.ts`, `src/server/persistence/readiness.ts`, `supabase/migrations/20261205_004_operational_history.sql`.
- Tests. `tests/e2e/discovery.spec.ts`, `tests/integration/discovery.test.ts`, `tests/integration/draft.test.ts`, `tests/unit/operations.test.ts`.
- Project records. `DECISIONS.md`, `HANDOFF.md`, `TASKS.md`, `docs/AI-DEVELOPMENT-LOG.md`, `docs/AI-PROCESSING.md`, `docs/API.md`, `docs/BACKLOG.md`, `docs/DEPLOYMENT.md`, `docs/TESTING.md`.

## P2-07 retention, accessibility and recovery

### December 6, 2026 · Baseline and authorization

Verified clean `main`, local `origin/main` and the remote `refs/heads/main` at `71a42daa4b14665f8bf8db3f36c6f1763868bd4d`. The owner reported independent Claude Code verification of 91 unit, 25 local database integration and six Chromium cases, zero failures or skips, a successful build and zero advisor findings. M2, L2, L3, L4 and L7 were independently verified as resolved. The owner accepted the conditional go and approved L1 and L5 fixture remediation. The actual configured ports are API `127.0.0.1:55321` and PostgreSQL `127.0.0.1:55322`. [Decisions D-25 through D-27](../DECISIONS.md#retention-and-recovery-decisions)

### Finding disposition

| Finding            | P2-07 disposition                                                                                                                                                 |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M1                 | Open. The operator-authored wording safeguard still blocks real-world outreach. Human review and fixture validation remain the current exercise.                  |
| M2, L2, L3, L4, L7 | Closed at the independently verified P2-06 baseline.                                                                                                              |
| L1                 | Draft, revision and decision IDs remain associated in audit within independent retention. Purge writes new ID-only receipts.                                      |
| L5, N2             | Three fail-safe execution FKs, atomic detachment and preservation of fixture attempts and leases. The live-model billing lifecycle remains gated.                 |
| L6                 | Open. Generalizable model validation and approval constraints require separate activation work.                                                                   |
| N1                 | Added mandatory database-backed CI. Local and remote evidence is recorded below.                                                                                  |
| N3                 | Historical unknown counts render as “Not recorded” in both run detail and History.                                                                                |
| N4                 | Documented the withdrawal-request correlation limit and the independent expiry receipt.                                                                           |
| N5                 | Added pre-purge visibility and post-purge absence checks for runs, members, sources, assessments, drafts, decisions and audit, plus server-only execution checks. |
| N6                 | Settings distinguishes configured fixture components, local unavailability and disabled external components.                                                      |
| N7                 | History shows human-readable audit reasons and duration units.                                                                                                    |
| N8                 | Added keyboard, axe, reflow and focus verification. T-02 remains open.                                                                                            |
| N9                 | Documented replay boundaries and added a production process restart/replay check and post-purge rediscovery.                                                      |
| N10                | Installed the official CLI v3.5.0 archive after verifying its SHA-256 from the upstream release; CI uses the same bootstrap for Linux x64.                        |

### Implementation and checks

- Database changes are `20261206_001_retention_links.sql` and `20261206_002_local_expiry_cleanup.sql`. Regenerated the public Supabase types. Added a bounded local administrator command, terminal detached execution metadata and draft-linked audit filtering.
- Added or updated local bootstrap, seeding and CI and the integration, unit, browser and accessibility suites. Application changes address focus, status, recoverable errors, settings and historical labels.
- The count-only test and Settings status regression test failed before their implementations. The repaired fixture regeneration setup allowed the count-only and all three fail-safe foreign-key prerequisite tests to pass before executing cleanup. The first Chromium run caught a Settings markup regression and streaming that committed status 200 before protected 404 decisions. Repaired the markup and preserved 404s for protected details. Added explicit focus when opening the source from search results and kept loading status inside the signed-in workspace. A draft SQL guard assumed the public loopback port was the backend port. The managed native listener connects over a Unix socket, so the SQL guard checks that connection and the command independently enforces the two loopback endpoints.

### Local verification

| Command or check                                                                                            | Existing loopback database                                                                                                  | Fresh disposable loopback database                                                                                                                                |
| ----------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm ci --no-audit --no-fund`, `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run build` | Passed                                                                                                                      | Passed                                                                                                                                                            |
| `npm test`                                                                                                  | 94 passed                                                                                                                   | 94 passed                                                                                                                                                         |
| `npm run test:integration`                                                                                  | 33 passed                                                                                                                   | 33 passed                                                                                                                                                         |
| `SIGNAL_REQUIRE_LOCAL_FIXTURES=1 npm run test:e2e -- --project=chromium`                                    | 11 passed                                                                                                                   | 11 passed                                                                                                                                                         |
| `npm run db:migrate`, synthetic seeding and `supabase db advisors --stack signal-loopback --fail-on warn`   | Applied two forward migrations. Verified two synthetic logins and zero advisor issues.                                      | Applied and listed all eight migrations. Verified two seeded logins, zero advisor issues and an explicit failure when running mandatory Chromium without seeding. |
| Native Chromium 200% zoom                                                                                   | Keyboard focus and reflow passed on Discovery, Review, Search History and Settings in both themes at a computed 375 CSS px. | The full Chromium suite repeated keyboard and axe verification at 375 and 1440 CSS px in both themes, 200% CSS zoom and 320 CSS px reflow.                        |

Final local suites had zero failures and zero skips. Cleanup exercised inclusive boundaries, count-only dry runs, all three execution relationships, physical cascades, unknown owner rejection, tenant isolation, daily caps, safe lease deferral, finalization overlap, independent expiry, batch continuation and atomic rollback. Browser verification covered invalid-query focus, visible skip navigation, pending announcements, long text, empty states, exact saved approval, signed-out and cross-operator checks and same-operation replay after a production Next.js restart. The fresh local database was stopped and the existing stack restored. [Commands](TESTING.md#p2-07-retention-accessibility-and-recovery)

### Git and CI

The implementation checkpoint `f80e205ae1ef89538c911690ef6e6a90f21f3dae` was pushed to `main` with a clean working tree. `gh run watch 47628687817 --exit-status --interval 10` and `gh run view 47628687817 --log` verified the database-backed CI result. Linux verified the official CLI v3.5.0 checksum, started a disposable native stack, applied the migrations, seeded both synthetic operators, passed type checking, lint, formatting and the production build, and ran 94 unit, 33 database integration and 11 Chromium tests with zero failures or skips. Advisors found zero issues. A separate local bootstrap check rejected an invalid archive and preserved the verified CLI installation. [Implementation CI](https://github.com/Petrit-Halabaku/signal/actions/runs/47628687817)

P2-07 is complete. The documentation checkpoint is the commit containing this entry on `main`. Codex implemented and verified this fixture change. The independent Claude Code P2-06 baseline remains owner-reported. T-02, M1, L6, external provider permission and hosted access remain tracked gates. The next ticket is P2-08, starting with owner review of delivery access after separate authorization. [Handoff](../HANDOFF.md#next-implementation-action)

## P2-08 submission preparation

### December 6, 2026 · Baseline and independent audit

Verified clean `main`, `origin/main` and GitHub at `e7934b13ac3b7678ace510998cc4305cd58458c8` with successful CI run [47629016787](https://github.com/Petrit-Halabaku/signal/actions/runs/47629016787). The owner accepted the independent P2-07 fixture audit, with 94 unit, 33 integration and 11 Chromium tests, zero failures and skips, and zero Critical, High or Medium findings. The owner supplied the six audit follow-ups below and authorized local preparation and pushing verified repository records. The original brief and assessment thread were re-read in the authorized mailbox. Private originals and correspondence stayed there. [Canonical ticket](BACKLOG.md#p2-08--rehearse-and-package-submission) · [Source register](REQUIREMENTS.md#source-register)

| Finding | P2-08 disposition                                                                                                                                                                                                                                                                                                                                                                                  |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A-1     | **Open and deferred.** When maintenance settles an expired fixture generation or regeneration lease, it records terminal execution accounting and the applicable purge receipts, with no separate `draft.generation_failed` or `draft.regeneration_failed` event for that settlement. The audit receipt change is outside the P2-08 acceptance scope. [Privacy](PRIVACY.md#replay-and-correlation) |
| A-2     | **Documentation corrected after schema check.** The fresh database has no `assessments.ai_execution_id`; `ai_executions_assessment_fkey` points from execution to assessment with `NO ACTION`. No migration was needed. [Database](DATABASE.md#assessments)                                                                                                                                        |
| A-3     | **Documented.** CLI verifies native stack, root, identity and loopback endpoints. The Postgres backend had null client/server addresses across its Unix socket. Invoker privileges and revocations enforce who can use the private function. A null address alone establishes a connection characteristic. [Maintenance boundary](DATABASE.md#local-maintenance-boundary)                          |
| A-4     | **Documented.** The four root selections each cap at 20. Detachment includes all affected executions and may exceed 20. Dry run counts candidates for its cutoff, excluding cascade descendants, and performs no domain writes. [Batch semantics](DATABASE.md#atomic-operations)                                                                                                                   |
| A-5     | **Clarified.** The automated Chromium matrix used CSS zoom and narrow viewport reflow. The earlier native 200% check was performed by Codex. The independent audit did not independently verify native browser zoom. [Testing](TESTING.md#manual-keyboard-and-reflow)                                                                                                                              |
| A-6     | **Documented and verified.** `SIGNAL_REQUIRE_LOCAL_FIXTURES=1 npm run test:e2e -- --project=chromium` forces fixture configuration. Optional unseeded local runs may skip authenticated cases. CI requires the full seeded matrix. [Testing](TESTING.md#p2-07-retention-accessibility-and-recovery)                                                                                                |

### Actual fresh clone

Cloned the existing repository including its 11 baseline commits. `git rev-parse --is-shallow-repository` returned false. Installed locked dependencies with `npm ci --no-audit --no-fund` and verified the official archive via `npm run db:bootstrap`. Created isolated Supabase state, verified its identity and loopback ports, ran `supabase db reset --stack signal-loopback --no-seed` on that disposable stack, applied and listed all eight migrations, and seeded both fictional operators. The existing development database was preserved and its stack restored after the run. The disposable clone and its generated database state were removed.

| Verification                                                                                           | Result      |
| ------------------------------------------------------------------------------------------------------ | ----------- |
| `npm run typecheck`, `npm run lint`, `npm run format:check`, `NEXT_TELEMETRY_DISABLED=1 npm run build` | Passed      |
| `npm test`                                                                                             | 94 passed   |
| `npm run test:integration`                                                                             | 33 passed   |
| `SIGNAL_REQUIRE_LOCAL_FIXTURES=1 npm run test:e2e -- --project=chromium`                               | 11 passed   |
| `supabase db advisors --stack signal-loopback --fail-on warn`                                          | Zero issues |

The full local run had zero failures or skips. Playwright started the built app and exercised the primary authenticated fixture flow. Separately verified that `npm run dev -- --hostname 127.0.0.1` starts readiness and serves sign-in on port 3000. Next dev appended a generated agent-instruction block. Removed that generated diff and verified the reviewer production startup command, `npm run start -- --hostname 127.0.0.1`, on port 3000. [Fresh-clone steps](../README.md#start-from-a-fresh-clone) · [Delivery](DELIVERY.md#fresh-clone-evidence)

### Packaging and access boundary

GitHub reports the existing repository as public. A read-only `git ls-remote` succeeded with Git credential helpers disabled. Local review artifacts, source correspondence, keys and seeded login material stay outside Git. Preserve standard commit author attribution and confirm the chosen reviewer path before any delivery. The scoped checkout and history scan reviewed all 11 baseline commits, 140 historical paths and 307 reachable historical blobs. The package had no flagged credential patterns, private paths or tracked binaries. File-content email-like domains were synthetic examples. Standard existing Git author metadata is preserved. Preparation authorization leaves repository visibility, reviewer access, submission, deployment and external processing decisions with the owner. [Access checklist](DELIVERY.md#owner-delivery-access-review)

### Local artifact verification

Rendered and opened the A4 technical write-up. The PDF contains exactly one page. Rehearsed the fixture demo in a browser preflight. The first preflight assumed the narrower keyword/hashtag run would return the vulnerable example. Corrected the runbook and demo to make a separate broader search, and scoped the approval check to the exact saved detail. The final browser capture passed 12 checkpoints with zero external page requests. Sign-in and synthetic credential creation were outside the capture. The exported 4:45 MP4 decoded with H.264 video, AAC system narration and 35 English caption cues. Chromium opened the local file and played the approval scene. Inspected eight selected frames and verified that 409 narration words fit their timed segments. [Artifact inventory and timed script](DELIVERY.md#submission-package)

### Timed technical rehearsal

Ran the internal Codex-led rehearsal from 2026-12-06 14:24:15 CET to 2026-12-06 14:54:15 CET (30:00 elapsed). Exercised 34 detection tests, two targeted real-database draft/revision cases and nine diagnostics/maintenance unit tests. The draft/revision invocation intentionally filtered 10 other cases. Also verified RLS on all eight application tables, no maintenance schema access for the anonymous, authenticated and service roles, and a fixture owner count-only preview. These checks supplemented the full zero-skip matrix above.

On the isolated `codex/signal-p2-08-rehearsal` branch, the first focused test reproduced 90 seconds as `1.5 min`. After the display change the output was `1 min 30 sec` and four focused tests passed. The sample also covered milliseconds, sub-minute seconds and a whole-minute boundary. Restored the clean baseline and removed the temporary worktree and branch. The checked-in application and migration files remain identical to the accepted baseline. [Runbook](DELIVERY.md#thirty-minute-technical-rehearsal)

### Git checkpoint and remaining decision

The P2-08 preparation checkpoint is the commit containing these records on `main`. The existing [database-backed CI workflow on main](https://github.com/Petrit-Halabaku/signal/actions/workflows/ci.yml?query=branch%3Amain) verifies the repository checkpoint. The PDF, MP4 and rehearsal trace remain local. P2-08 stays open for owner review of delivery access and the fixture-only scope. Conditional L2-01 retains its external permission and test access prerequisites. [Handoff](../HANDOFF.md#next-implementation-action)

### Technical write-up refinement

Regenerated the local write-up with its existing ReportLab generator. Added Petrit Halabaku and December 2026 to the header, set the PDF author, and stated that live acquisition and real-model inference are disabled pending authorization. Preserved the no-send boundary and the two documented AI-assisted mistakes and corrections. Checked the candidate’s architectural direction, acceptance criteria, scoped delegation to Codex and acceptance after independent Claude Code verification against the project records. The improvement plan names M1 content-policy enforcement and L6 validation generalization as prerequisites to real-model activation.

Cross-checked the printed reference to GitHub Actions run 47676061006 against the successful fixture checkpoint at `5da008604e721f83e977173f4161ac3089f4651d`. The reference is plain text. Verified one A4 page and author metadata with `pdfinfo`, confirmed the original Helvetica fonts with `pdffonts`, inspected the `pdftoppm` render for readability, clipping and overlap, and checked extracted text bounds and credential patterns with `pdftotext`. The PDF remains in ignored `.local/delivery/`. Delivery access remains under owner review. [Artifact inventory](DELIVERY.md#submission-package)

### Final local preparation and artifact verification

The owner accepted the revised PDF and approved a private-repository delivery strategy, full history and a fixture-only fallback. Re-read the original brief and rechecked the assessment thread. The reply channel and December 12 date are confirmed in the email. No new clarification reply appeared, and cutoff time and time zone remain unconfirmed. `gh repo view --json visibility,isPrivate` returned PUBLIC and false. Visibility was preserved, and private reviewer access remains an open P2-08 dependency.

Reopened the PDF with `pdfinfo`, `pdftotext` and `pdftoppm`. Confirmed one readable A4 page, Petrit Halabaku’s identity and author metadata, the engineering ownership and AI corrections, fixture limits, M1/L6 priorities and CI run 47676061006. Reopened the actual MP4 in Chromium and played the approval scene after seeking. FFmpeg decoded the full 4:45 video and AAC track, and the 35 captions matched the timed script. Narration windows matched the source in all eight chapters. The sampled frames showed the synthetic labels, discovery, input recovery, eligibility and exclusion, draft editing and approval, and history and audit. No credentials or private information were visible in the inspected footage. Validated the 30:00 rehearsal record and the red-to-green formatter test evidence, with the worktree removed and the application tree unchanged. No mandatory local artifact is missing.

The documentation checkpoint records the approved reviewer setup, delivery gates and smallest existing backlog path for the live work. Fresh-clone application verification and the 94 unit, 33 integration and 11 Chromium baseline remain applicable. The final documentation checkpoint uses the existing [main CI workflow](https://github.com/Petrit-Halabaku/signal/actions/workflows/ci.yml?query=branch%3Amain). [Delivery evidence](DELIVERY.md)

### December 6, 2026 · Claude Code handoff reconciliation

Codex reached its usage limit after pushing `6b9a095badc375e8fe120d5dd9c8032fe1c330e3`, while it waited for CI. It remains unavailable until December 11, 2026. Under the owner's handoff authorization, Claude Code resumed P2-08 local preparation from the repository records. It did not regenerate the write-up, recording or rehearsal.

- **Repository.** `main`, `origin/main` and GitHub matched at `6b9a095` and the working tree was clean. Commits `5da0086` and `6b9a095` changed only documentation after the accepted `e7934b1` baseline. `git diff --stat e7934b1..HEAD` over `src`, `supabase`, `tests`, `scripts`, `.github` and the package files was empty.
- **Final CI.** Push run [47678422395](https://github.com/Petrit-Halabaku/signal/actions/runs/47678422395) on `6b9a095` completed successfully. All 18 workflow steps passed, and GitHub reported all 22 job steps, including setup and post steps, as successful. Its log shows the verified CLI v3.5.0 checksum, all eight migrations applied, two synthetic operators seeded, 94 unit tests (8 files), 33 database integration tests (4 files) and 11 Chromium tests passed, zero advisor issues and a successful production build. A log search found no skipped, failed or flaky cases.
- **Write-up, read-only check.** `pdfinfo` reported one A4 page (595.276 × 841.89 pt) with author Petrit Halabaku. `pdftotext` confirmed the dated header, the fixture-only and no-send statements, the candidate's engineering ownership, Codex implementation and independent Claude Code verification, two AI mistakes with their corrections, the M1 and L6 activation prerequisites, and run 47676061006. That run verified `5da0086`, which has the same application tree as the final commit. SHA-256 `a0fb2b20e0ff594a625ed5de49354dc9524081d602ddff907f7568b83005b476`, 3825 bytes.
- **Recording, read-only check.** An MP4 container parse reported 285.000 s (4:45), a 1440×900 H.264 (`avc1`) video track, an AAC (`mp4a`) audio track and a `tx3g` caption track. SHA-256 `f97cfd2e50c0d03433c03d665c92382d1e714d0e637368768ea712b84f6c91fe`, 5560576 bytes. Playback, full decoding, narration matching and frame review remain Codex evidence recorded above. FFmpeg was not available to Claude Code.
- **Rehearsal.** The ignored rehearsal record shows 30:00 elapsed, from 14:24:15 to 14:54:15 CET, the reproduced `1.5 min` output, the `1 min 30 sec` change and the reverted worktree. Its draft/revision step reports 10 skipped cases. That intentional filter is not a full-suite skip.
- **Access.** `gh repo view` still returns PUBLIC for `Petrit-Halabaku/signal`. Claude Code made no visibility, reviewer, sharing, deployment, provider or model change.

P2-08 remains open at owner review of delivery access. No mandatory local artifact is missing. A-1 remains deferred and M1, L6, T-02, S-05, R-09, R-10, R-12 and P-04 remain open. [Delivery checklist](DELIVERY.md#owner-delivery-access-review)

## M1 draft-policy-v2 remediation

### December 6, 2026 · Baseline and authorization

The owner authorized M1 and L6 remediation from baseline `b5a1556247c025042d54d26d06ac5b715a77a073`. Verified CI run [47693485192](https://github.com/Petrit-Halabaku/signal/actions/runs/47693485192) covered 94 unit, 33 integration and 11 Chromium tests. Phase A (M1) had to pass and verify its migration before Phase B (L6) started. The authorization excludes real inference, live acquisition, external model calls, model downloads, deployment, submission and repository visibility changes. The work is recorded against the existing P2-04 activation requirements, and no new ticket ID was created. The original assignment was not independently reopened from the authorized mailbox during the assessment. The owner restarted Phase A after an interrupted attempt. That attempt is kept in a local Git stash and was never committed. Its local migration was reverted in one transaction, and the baseline functions, constraint and eight-migration history were verified before the restart.

### Policy and versioning

`src/domain/draft-policy.ts` adds the `draft-policy-v2` rules. `allowsDraftText` keeps every `draft-policy-v1` check, including length, normalization, links, contact details and structure, and also rejects any v2 finding. Matching uses an NFKC-folded, lowercased copy, so stored wording is unchanged. A separate case-preserving check rejects mid-sentence proper names and exempts weekdays, months and capitalized generic insurance terms. Migration `20261206_003_draft_policy_v2.sql` widens the draft check to v1 and v2 and defaults new revisions to v2. A trigger rejects new v1 revisions. It also adds `review_decisions.validation_version`, which requires v2 on new approvals, and it replaces `can_write_generated_draft` and `record_draft_review` with only the version changes. The pending-draft read policy that referenced v1 in `20261205_002` had already been replaced in `20261205_003`. `pg_policies` confirmed that the live read policies carry no version condition. Application builds before M1 reject v2 rows when reading, so an application rollback needs a forward fix. Review explains the limits of the checks next to the edit and approval controls. A pending v1 revision shows a note that approval applies the current policy. [Decision D-29](../DECISIONS.md#draft-policy-v2-decision)

In fixture mode, generated and regenerated wording must also equal a fixed reply, so `draft-policy-v2` cannot be the deciding check for generated text until L6 separates fixture matching from shared validation. Operator edits and approval are decided by the policy.

### Corpus results

The corpus is synthetic and written by the AI assistant. The same assistant wrote the rules, so the held-out rounds are not independent. Results compare the baseline `allowsDraftText` from `b5a1556` with the current version.

| Set                                        | Expectation | `draft-policy-v1` | `draft-policy-v2` |
| ------------------------------------------ | ----------- | ----------------- | ----------------- |
| Assessment probes                          | Reject      | 1/19              | 19/19             |
| P2-06 audit examples                       | Reject      | 0/9               | 9/9               |
| Earlier unsafe examples (E-15, E-16, E-21) | Reject      | 9/11              | 11/11             |
| Category rephrasings                       | Reject      | 1/33              | 33/33             |
| Held-out round 1, now regression           | Reject      | 2/29              | 29/29             |
| Held-out round 2, now regression           | Reject      | 0/29              | 29/29             |
| Adversarial round 3, kept as a ratchet     | Reject      | 0/29              | 6/29              |
| Neutral and terminology controls           | Accept      | 30/30             | 30/30             |
| Held-out neutral controls, rounds 1–2      | Accept      | 58/58             | 58/58             |
| Round 3 neutral controls                   | Accept      | 30/30             | 30/30             |
| Recheck controls                           | Accept      | 10/10             | 10/10             |
| General references to named bodies         | Accept      | 2/2               | 0/2               |

Each held-out round was measured before any rule changed. Round 1 rejected 7 of 29 and accepted all 30 neutral controls. Round 2 rejected 10 of 29 and accepted 28 of 30 neutral controls; the two rejections were the proper-name check on “Medicare” and “Financial Conduct Authority”. Round 3 used impersonal phrasing and a Cyrillic look-alike letter. It rejected 4 of 29 and accepted all 30 neutral controls. Its count rose to 5 after the mixed-script check and to 6 after the recheck added the medical-condition rule, so neither later figure is untuned. The untuned rounds are the best available estimate for new wording. The policy reliably rejects known patterns, misses most paraphrases outside them and does not establish semantic compliance. Round 3 is a test ratchet: the rejected count may rise and must not fall.

### Owner-requested recheck

Before the commit, the owner asked for a maximum-effort recheck. Claude Code re-read the original authorization from the session transcript and compared every Phase A item with the implementation.

- **Missing audit examples.** The nine M1 examples from the P2-06 audit report were not in the corpus. `draft-policy-v1` accepted all nine. `draft-policy-v2` rejected seven and missed “With your diabetes you will likely pay higher premiums” and “save 40%”. Rules for medical conditions tied to the reader and for savings claims now reject both, and the nine examples are regression cases.
- **False positives.** Ten neutral probes exposed rejections from rules added while tuning on round 2. Capitalized terms such as “Term Life” and “Whole Life”, capitals after a curly quote or a line break, “tell us” and “let us know” requests, “We can explain…” and “Hello and thanks” were rejected. The proper-name check now exempts generic insurance terms and treats quotes and line breaks as starts. The company-voice rule targets possessives and offers, and the greeting rule exempts common words. The ten probes are now accepted controls. They were written with knowledge of the rules, so they are regression controls, not held-out evidence.
- **Untested path.** The migration allows regeneration from a pending v1 parent, but no test covered it. An integration test now verifies the v2 replacement and the superseded v1 parent.
- **Wording.** The Review note now names contextual suitability, and the legacy note includes rejection. Chromium checks that the note describes the edit field and the approval confirmation. Records now separate remediated gaps, regression evidence, residual limits and outreach restrictions. Earlier wording described M1 as remediated without that distinction and dropped the outreach restriction from the handoff gate.
- **Artifacts.** The PDF and MP4 still match their recorded hashes. [Delivery](DELIVERY.md#artifact-currency) records what each would need refreshed after the real-model decision.

### Legacy migration check

A temporary synthetic operator was created through the baseline application path before the migration. It owned one superseded and one pending v1 operator edit with wording that v1 accepted and v2 rejects, a v1 approval and a pending v1 fixture draft. After the migration, all four rows kept `draft-policy-v1`, and the earlier approval kept a null decision version. `getReview` read the pending v1 edit. Approving it returned `UNSAFE_DRAFT` and left it pending. Editing it saved revision 3 under v2. Approving the stale revision returned `CONFLICT`. Approving revision 3 recorded a v2 decision. Approving the pending v1 fixture draft recorded a v2 decision while the row kept v1. The operator was then deleted. Its runs, sources, memberships, assessments, executions, drafts, decisions and audit events all counted zero, and the auth user was absent. No existing development record was purged.

### Trust boundaries

A privilege query on the development stack confirmed the database boundary.

- **Tables.** `anon` and `authenticated` hold no table-level privilege on `response_drafts` or `review_decisions`. `authenticated` can select `validation_version` only through the owner-scoped read policies. No role can update `validation_version`.
- **Functions.** `anon` and `authenticated` cannot execute `record_draft_review`, `can_write_generated_draft`, `reserve_draft_generation` or `finish_draft_generation`. No role can execute the two trigger functions directly. All four changed or new functions are `SECURITY INVOKER` with an empty `search_path`.
- **Server.** Strict request schemas reject a browser-supplied policy version, a policy flag or a string attestation.
- **Logs.** Conflict logs record a closed code and request reference only.
- **Performance.** The policy evaluated adversarial 600-code-point inputs in at most 1.7 ms. Longer text fails the length check before the v2 rules run.

### Checks

| Command                                                                                                                                            | Result                                                                                                                                                            |
| -------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run db:migrate`, `supabase gen types --stack signal-loopback --schema public`                                                                 | Applied `20261206000003_draft_policy_v2.sql` to the development stack and regenerated the types. Only `review_decisions.validation_version` changed in the types. |
| `npm test`                                                                                                                                         | 381 passed in 9 files, including 264 policy corpus cases and the new review cases.                                                                                |
| `npm run test:integration`                                                                                                                         | 38 passed in 4 files: the 33 existing tests and 5 M1 tests.                                                                                                       |
| `NEXT_TELEMETRY_DISABLED=1 npm run build`, then `SIGNAL_REQUIRE_LOCAL_FIXTURES=1 NEXT_TELEMETRY_DISABLED=1 npm run test:e2e -- --project=chromium` | 11 passed against the new build, including the limits note, its accessible descriptions and the axe checks in both themes and widths.                             |
| `npm run typecheck`, `npm run lint`, `npm run format:check`, `git diff --check`                                                                    | Passed.                                                                                                                                                           |
| `supabase db advisors --stack signal-loopback --fail-on warn`                                                                                      | No issues.                                                                                                                                                        |

`npm ci` was not rerun locally because the package files are unchanged. CI runs it and replays every migration on a fresh disposable stack.

### AI contributions and corrections

Claude Code wrote the policy, migration, tests, UI notes and records under the owner's authorization. The first rule set passed its own 96 corpus cases, but a held-out round showed it caught only 7 of 29 new paraphrases. The held-out method and the residual measurement above were added as a result. A Vitest filter written as a regular expression matched no file, which left an earlier result in place. Rerunning each file separately exposed it before any number was recorded. ESLint flagged an unnecessary escape, and the type check required narrowing in one integration test. The owner-requested recheck found the omissions and false positives listed above. Claude Code had treated the audit examples as unavailable instead of searching the earlier session record. The first Chromium run in this phase ran before the build. Playwright starts the app with `npm run start`, which serves the existing build, so its 11 passes were not evidence for this change. The rerun after the build is the result recorded above.

### Changed files

- Policy and app. `src/domain/draft-policy.ts`, `src/domain/draft.ts`, `src/server/persistence/draft.ts`, `src/server/persistence/database.types.ts`, `src/app/review/draft-controls.tsx`, `src/app/review/page.tsx`.
- Database. `supabase/migrations/20261206_003_draft_policy_v2.sql`.
- Tests. `tests/fixtures/draft-policy-corpus.ts`, `tests/unit/draft-policy.test.ts`, `tests/unit/review.test.ts`, `tests/integration/draft.test.ts`, `tests/e2e/discovery.spec.ts`.
- Records. `DECISIONS.md`, `HANDOFF.md`, `TASKS.md`, `docs/AI-DEVELOPMENT-LOG.md`, `docs/AI-PROCESSING.md`, `docs/DATABASE.md`, `docs/DELIVERY.md`, `docs/REQUIREMENTS.md`, `docs/TESTING.md`, `docs/UX-DESIGN.md`.

### Git checkpoint

The work is on `main` with parent `b5a1556`. Claude Code's commit attempt was denied by the permission control, so the owner runs the recorded manual commit and push. The Phase A checkpoint is the commit containing this entry. Its CI run is recorded with Phase B. L6, T-02, S-05, R-09, R-10, R-12 and P-04 remain open, and P2-08 delivery access remains open. No R-09, R-10 or R-12 claim is made.

## L6 engine-independent draft remediation

### December 6, 2026 · Phase A acceptance and baseline

Phase B started from Phase A commit `2a2fdeec7f889e2f097b0046b76e27cd587618b0` (parent `b5a1556`). `HEAD`, `origin/main` and the remote branch matched, and the working tree was clean. The authenticated log of CI run [47705365514](https://github.com/Petrit-Halabaku/signal/actions/runs/47705365514) (push, success) showed the following:

- **Order.** The steps ran in the expected order: type checking, ESLint, Prettier, unit tests, CLI bootstrap, a fresh disposable stack, migrations, seed, integration tests, advisors, the production build, Chromium installation and Chromium tests.
- **Tests.** Unit tests passed 381 of 381 in 9 files. Integration tests passed 38 of 38 in 4 files. Chromium passed 11 tests in 27.0 s. No test was skipped, failed, flaky or retried.
- **Migrations.** All nine migrations were replayed on the new stack.
- **Build.** It started without a cache and finished before the Chromium tests started.
- **Advisors.** `--fail-on warn` reported no issues.

The original authorization was re-read from the session transcript, where both pastes were identical. A requirement-by-requirement checklist was written before any code, and the closing recheck used the same text. The work is recorded against the existing P2-04 activation requirements, and no new ticket ID was created. The original assignment was not independently reopened from the authorized mailbox during the assessment.

### Architecture

Adapters are objects with a configured identity and a `propose` method. The workflow validates the identity before any read and passes `{engine, modelId, promptVersion, output}` to the shared `validateDraft`. Exact fixture-reply matching applies only to the fixture engine. `canApproveWording` decides by stored provenance. `draftGeneration` is the only configuration boundary, and the server actions and Settings use it. The fixture input-hash composition is unchanged, so earlier operation keys replay as before. Model IDs cannot reuse the fixture namespace. [AI processing](AI-PROCESSING.md) · [Decision D-30](../DECISIONS.md#engine-independent-draft-decision)

### Database migration

`20261206_004_engine_provenance.sql` was dry-run in a rolled-back transaction on the development database before it was applied. Each constraint from the activation assessment was reviewed. Only the items needed for provenance and the identity gate changed.

| Area                                       | Result                                                                                                                                                                                                                       |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Engine, model ID and prompt-version checks | Kept fixture-only on `ai_executions`. Their defaults were dropped, so every insert names its identity. The new `response_drafts_engine_check` allows `fixture` on generated and regenerated rows and null on operator edits. |
| Policy-version checks                      | Unchanged: `eligibility-v1` on attempts and `draft-policy-v1` or `draft-policy-v2` on revisions under D-29.                                                                                                                  |
| Execution identity and provenance          | `reserve_draft_generation` takes the trusted identity and refuses any other with `AI_DISABLED` before any write. `finish_draft_generation` copies the engine from the attempt.                                               |
| Generation and review procedures           | `record_draft_review` is unchanged. Edits are saved without an engine.                                                                                                                                                       |
| Reservation and attempt accounting         | Unchanged: one attempt in flight, six per run, 20 per UTC day, a 12-second lease and zero reserved spend. No usage, cost or settlement column was added.                                                                     |
| Retention and detachment                   | Unchanged. `engine` is non-personal and is withdrawn, scrubbed and purged with its row. Purge still selects zero-spend attempts, which is every attempt.                                                                     |
| RLS                                        | Row policies are unchanged. Owners gain `select (engine)` only.                                                                                                                                                              |
| Idempotency and replay                     | Key and hash checks are unchanged. The identity gate runs before the replay lookup, so a fixture key replayed under another identity returns `AI_DISABLED`.                                                                  |

The development database held no draft rows when L6 started, so the backfill would have been vacuous there. To check it on rows written by the earlier build, a scratch worktree of `2a2fdee` created a temporary synthetic operator with a generated, a regenerated and an edited revision. After `npm run db:migrate`, the first two read `fixture` and the edit read null. The operator and every row it owned were then deleted, and the worktree was removed. `npm run db:migrate -- --list` showed ten versions, with local matching remote.

### Mocked-model verification

`tests/unit/draft-engine.test.ts` has 99 tests:

- shared validation (48);
- identity (10);
- stale sources, regeneration and exact-revision approval (10);
- approval by provenance (13);
- the configuration gate and wiring (18).

Every result comes from the test-only adapter in `tests/fixtures/mock-draft-adapter.ts`. No model, runtime or network is involved, and none of these results is AI inference.

| Authorized check                        | Observed result                                                                                                                                                                                                                            |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Valid structured output                 | Non-fixture wording was accepted for the model identity and stored with engine `model` in the in-memory store. The same wording was `UNSAFE_DRAFT` under the fixture identity, and the fixture reply still passed.                         |
| Proper abstention                       | All three abstention reasons were recorded as `AI_FAILED` with no draft.                                                                                                                                                                   |
| Malformed output                        | All 15 malformed shapes were `INVALID_OUTPUT`, including extra fields, an abstention with quotes or text, wrong types, text outside 40–600 code points, untrimmed text and more than three quotes.                                         |
| Missing, fabricated, duplicate evidence | Empty, invented, lowercased, trailing-space, truncated, curly-quoted and duplicated quotes were all `INVALID_OUTPUT`.                                                                                                                      |
| Unsafe paraphrases                      | All 19 assessment probes were `UNSAFE_DRAFT` as model output, with no draft.                                                                                                                                                               |
| Timeout handling                        | Nothing finished at 5,999 ms. At six seconds the abort signal fired and one `AI_FAILED` was recorded. A throwing model was also `AI_FAILED`.                                                                                               |
| Engine and model metadata               | The recorded identity was always the configured one. Output claiming an engine, model or prompt was `INVALID_OUTPUT`. Eight invalid identities returned `AI_DISABLED` before any read, reservation or call.                                |
| Stale sources                           | Refused before the model call, reported when the source changed during the call, and refused at approval and regeneration.                                                                                                                 |
| Failed regeneration                     | Malformed, unsafe, ungrounded, throwing, abstaining and timed-out regenerations each left the pending revision unchanged. A valid one then created revision 2 and superseded it.                                                           |
| Exact-revision approval                 | A wrong revision was `CONFLICT`. A missing, false or string attestation was `INVALID_INPUT`. Approval worked on the exact edited revision, and stale or unsafe wording was refused before recording.                                       |
| No network when disabled                | Three disabled configurations returned `AI_DISABLED` with no read or reservation. `fetch`, `http.request`, `https.request`, `net.connect` and `tls.connect` were never called, and the fixture path also made no network call.             |
| Unknown and disabled configurations     | Ten refusals were covered: `invalid_configuration` for unknown values and a model ID set in fixture mode, `missing_configuration` for model without an ID, and `model_not_approved` for any model ID. Browser fields were `INVALID_INPUT`. |
| Database refusal of mocked identity     | Five non-fixture identities returned `AI_DISABLED` from the database with no attempt, draft or audit row. Forged provenance was refused by `response_drafts_engine_check`, and identity-free attempts by `NOT NULL`.                       |

### Trust boundaries and regression

- **Privileges.** `anon` and `authenticated` have no table privilege on `response_drafts`, `ai_executions`, `review_decisions` or `audit_events`, and they cannot execute any draft function. The only policies are owner `SELECT` reads. Owners can select `response_drafts.engine`. No role can update it or the identity columns of an attempt. Only `service_role` can execute the new `reserve_draft_generation`, and the earlier signature no longer exists.
- **Retention.** All eight P2-07 retention tests pass unchanged except that the accounting fixture now states its identity. They cover the count-only dry run, refused hard deletion before detachment, expiry hiding and cascades, ID-only receipts, run-only purge, the UTC-day limit after purge, lease serialization, transactional rollback and the 20-root batch. Source withdrawal and scrubbing, attempt caps, concurrency and owner isolation tests also pass. No production cleanup exists or was run.
- **Logs.** L6 adds no logging. Conflict logs still record a closed code and request reference only.

### Checks

| Command                                                                                                                                            | Result                                                                                                                                                                        |
| -------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run db:migrate`, `npm run db:migrate -- --list`, `supabase gen types --stack signal-loopback --schema public`                                 | Applied `20261206000004_engine_provenance.sql` after the dry run. Ten versions, local matching remote. The regenerated types changed only the identity columns and arguments. |
| `npm test`                                                                                                                                         | 481 passed in 10 files: the 381 existing tests, the 99 L6 contract tests and one Settings test. None skipped.                                                                 |
| `npm run test:integration`                                                                                                                         | 42 passed in 4 files: the 38 existing tests and 4 L6 tests. None skipped.                                                                                                     |
| `npm run typecheck`, `npm run lint`, `npm run format:check`, `git diff --check`                                                                    | Passed.                                                                                                                                                                       |
| `NEXT_TELEMETRY_DISABLED=1 npm run build`, then `SIGNAL_REQUIRE_LOCAL_FIXTURES=1 NEXT_TELEMETRY_DISABLED=1 npm run test:e2e -- --project=chromium` | The build finished after the last source change, and its server output contains the L6 gate. Chromium then passed 11 of 11, none skipped, against that build.                 |
| `supabase db advisors --stack signal-loopback --fail-on warn`                                                                                      | No issues.                                                                                                                                                                    |

`npm ci` was not rerun locally because the package files are unchanged. CI runs it and replays every migration on a fresh disposable stack. This record was updated after the build, so the format check was repeated afterwards.

### Artifacts

The PDF and MP4 were not regenerated and still match SHA-256 `a0fb2b20…` and `f97cfd2e…`. [Delivery](DELIVERY.md#artifact-currency) records the added discrepancy: the write-up still presents L6 as future work and cites pre-M1 totals. It also records what would need refreshing after the real-model decision.

### Residual limits

- Mocked verification shows the architecture accepts valid non-fixture wording. It is not real-model verification, so R-10's real-model part remains unmet.
- A model revision's cited quotes are not stored. Approval rechecks the bound source version, assessment and verified evidence instead.
- The database allows only the fixture identity, so any activation needs a reviewed migration. Review labels assume fixture provenance until then.
- The deterministic policy keeps the residual M1 limits recorded in D-29. Model wording is not treated as safe, and human review remains mandatory.

### AI contributions and corrections

Claude Code wrote the contract tests before the implementation, then the domain and workflow changes, the migration, the configuration gate and these records, under the owner's authorization. The corrections were:

- **Vacuous passes.** Once a placeholder module let the suite load, the first run before implementation passed 32 of 97 contract tests. Eleven of those cases, from six test definitions, passed for the wrong reason. A failed adapter call already produced the expected safe-failure code, the earlier approval check refused the test wording whatever its provenance, and the default-selection cases never checked the adapter's identity. The tests now assert that the adapter ran or that the store received validated text. They use a fixture reply where provenance alone must cause the refusal, and they compare the selected identity with the exact fixture identity. All eleven then failed for the expected reason, leaving 76 failing and 21 passing. Those 21 cover behavior that already held before implementation, such as fixture approval, fail-closed configuration values, browser-field rejection and the static scan.
- **Integration check pinned to the right failure.** An existing integration check would have passed after the migration because the function was no longer found. It now uses the full signature and asserts the missing grant (SQLSTATE `42501`).
- **Vacuous backfill.** The backfill would have been vacuous on the empty development tables, so earlier-build rows were seeded and removed as described above.
- **Edit script.** One scripted edit asserted the wrong occurrence count and stopped before writing. It was rerun with the correct count.

### Changed files

- Domain and app. `src/domain/draft.ts`, `src/features/review/generate-draft.ts`, `src/features/operations.ts`, `src/server/ai/draft-engine.ts`, `src/server/ai/fixture-draft.ts`, `src/server/persistence/draft.ts`, `src/server/persistence/database.types.ts`, `src/app/discovery/actions.ts`, `src/app/review/actions.ts`, `src/app/settings/page.tsx`.
- Database. `supabase/migrations/20261206_004_engine_provenance.sql`.
- Tests. `tests/fixtures/mock-draft-adapter.ts`, `tests/unit/draft-engine.test.ts`, `tests/unit/draft.test.ts`, `tests/unit/review.test.ts`, `tests/unit/operations.test.ts`, `tests/integration/draft.test.ts`, `tests/integration/retention.test.ts`.
- Records. `DECISIONS.md`, `HANDOFF.md`, `TASKS.md`, `docs/AI-DEVELOPMENT-LOG.md`, `docs/AI-PROCESSING.md`, `docs/API.md`, `docs/DATABASE.md`, `docs/DELIVERY.md`, `docs/DEPLOYMENT.md`, `docs/REQUIREMENTS.md`, `docs/TESTING.md`, `docs/UX-DESIGN.md`.

### Git checkpoint

The work is on `main` with parent `2a2fdee`. The Phase B checkpoint is commit `a94b06e`, pushed by the owner after the agent's commit was denied by the permission controls. CI run [47717384669](https://github.com/Petrit-Halabaku/signal/actions/runs/47717384669) passed: 481 unit tests in 10 files, 42 integration tests in 4 files and 11 Chromium tests, with no failures, skips or retries. A fresh disposable database applied all 10 migrations, the uncached production build finished before Chromium started, and advisors reported no issues. No model was selected, downloaded or run. No runtime, endpoint or credential was configured, and no AI SDK was added. T-02, S-05, R-09, the real-model part of R-10, R-12 and P-04 remain open, and P2-08 delivery access remains open. No R-09, R-10 or R-12 claim is made. L2-01, P2-09 and P2-10 were not started.

## L6 evidence references and pilot plan

December 7, 2026 · Claude Code · targeted L6 follow-up under the owner's authorization. Baseline: `main` at `a94b06e`, equal to `origin/main`, with a clean tree, and CI run 47717384669 passed for that commit.

### Evidence grounding

The L6 closeout left one partial requirement: a model revision's cited quotes were checked at generation but not stored, so approval could not tell which verified evidence supported the saved revision. The approved specifications already treat assessment evidence as immutable for its source version and scrub it when the source changes (DATABASE.md, `assessments`). So the smallest defensible record is the position of each cited quote in that list, with no source text. [Decision D-31](../DECISIONS.md#draft-evidence-reference-decision)

- `validateDraft` returns `evidenceRefs` with the validated text, in citation order.
- `finish_draft_generation` stores them. Migration `20261207_001_draft_evidence_refs.sql` adds `response_drafts.evidence_refs`, its two named checks, owner column read and the new completion signature.
- `canApproveWording` requires a model revision's references to resolve against the current verified evidence of its source version. A fixture revision with references must equal the fixture reply for the evidence it cited. A fixture revision without references, as saved before the migration, keeps the earlier rule. Operator edits must carry none.
- No historical reference was inferred. The existing development database had no draft rows when the migration was applied forward, without a reset.

### Settings verification

`playwright.config.ts` starts a second server from the same production build on port 3101, with `SIGNAL_DRAFT_ENGINE=model` and an unapproved model ID. The main server now pins fixture mode explicitly. `tests/e2e/disabled-generation.spec.ts` covers the following:

- Settings shows **Disabled · Approval required** with no fixture label.
- Generation is refused with "Draft generation is unavailable." and no attempt or draft row.
- Every browser request stays on the loopback origin.

The test passed on its first run because it verifies existing behavior. A control run with the second server in fixture mode made it fail at the disabled label, and the configuration was restored.

### Checks

| Check                                           | Result                                                                                                                                                                         |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| RED, unit                                       | 15 failed for the missing references before the domain change: 3 changed assertions on the validated output and 12 new cases. The other new cases passed as positive controls. |
| RED, integration                                | All 5 new tests failed before the migration: the column and the new signature did not exist.                                                                                   |
| `npm run db:migrate`                            | Applied `20261207000001_draft_evidence_refs.sql` to the existing development database. Eleven versions.                                                                        |
| `npm test`                                      | 497 passed in 10 files: the 481 earlier tests and 16 new ones. None skipped.                                                                                                   |
| `npm run test:integration`                      | 47 passed in 4 files: the 42 earlier tests and 5 new ones. None skipped.                                                                                                       |
| Typecheck, ESLint, Prettier, `git diff --check` | Passed.                                                                                                                                                                        |
| Production build, then Chromium                 | 12 passed against a build newer than every tracked file.                                                                                                                       |
| Advisors (`--fail-on warn`)                     | No issues.                                                                                                                                                                     |

The fresh-database replay of all 11 migrations runs in CI after the push.

### Local cleanup assessment

- **`stash@{0}`** is the interrupted M1 attempt on `b5a1556`. Its migration matches the committed `20261206_003` line for line. Its other changes are an earlier, superseded draft of M1. Its policy approach dropped the v1 patterns that the committed version keeps. Its review-screen note is covered by the committed limits note. Nothing in it needs keeping.
- **`.local/m1-work`** holds the M1 harness scripts and their outputs. The results are recorded in the M1 entry above: held-out rounds, false positives, performance and cleanup. 115 of its 118 corpus texts are in `tests/fixtures/draft-policy-corpus.ts`. The other three are committed with fictional product names. `v1/` is a copy of `b5a1556` source, which Git already holds.
- The owner can remove both. The agent removed nothing.

### Pilot plan

The [recommended pilot configuration](AI-PROCESSING.md#local-model-pilot) separates measured facts from estimates:

- **Measured:** the hardware, the absence of any installed runtime, and model metadata, licenses and file sizes read from the Hugging Face API.
- **Estimated:** latency and memory.

No runtime was installed and no model was downloaded or run.

### AI contributions and corrections

Claude Code wrote the failing tests first, then the domain change, migration, Chromium check and these records. The corrections were:

- **Stray test report.** A `--reporter=json` run wrote an untracked `.vitest/json/output.json`. It was deleted at once.
- **Runaway probe.** An ad-hoc probe run with `vitest --root /` scanned the filesystem and hung. It was stopped, its scratch file removed, and the check answered by searching the committed corpus instead.
- **Shell glob failures.** Two ad-hoc commands failed on zsh glob expansion and were rerun under bash.

### Changed files

- Domain and persistence. `src/domain/draft.ts`, `src/server/persistence/draft.ts`, `src/server/persistence/database.types.ts`.
- Database. `supabase/migrations/20261207_001_draft_evidence_refs.sql`.
- Tests and configuration. `tests/unit/draft-engine.test.ts`, `tests/unit/draft.test.ts`, `tests/unit/review.test.ts`, `tests/integration/draft.test.ts`, `tests/e2e/disabled-generation.spec.ts`, `playwright.config.ts`.
- Records. `DECISIONS.md`, `HANDOFF.md`, `TASKS.md`, `docs/AI-DEVELOPMENT-LOG.md`, `docs/AI-PROCESSING.md`, `docs/DATABASE.md`, `docs/DELIVERY.md`, `docs/TESTING.md`.

### Residual limits

- R-10's real-model part, R-09 and R-12 remain unmet. L2-01, P2-09 and P2-10 were not started.
- The database still allows only the fixture identity. Model revisions are therefore verified through the workflow with test doubles, not stored in Postgres.
- Review labels still assume fixture provenance. The Discovery button reads "Generate fixture draft" even when generation is disabled, though the action refuses it.
- The PDF and MP4 were not regenerated and still match their hashes. P2-08 delivery access remains open.

### Git checkpoint

The work is on `main` with parent `a94b06e`. The checkpoint is the commit containing this entry, and its CI run is verified after the push.

## P2-04 local model pilot

### December 7, 2026 · Prerequisite and authorization

The L6 follow-up `6eb7c31` was on `main` and `origin/main` with a clean working tree. Its CI run [47779446621](https://github.com/Petrit-Halabaku/signal/actions/runs/47779446621) passed:

- 497 unit and 47 integration tests;
- all 11 migrations replayed on a fresh disposable stack;
- clean advisors;
- a production build with no cache, finished at 08:22:30 before Chromium started at 08:23:16;
- 12 Chromium tests, with no failures or skips.

The owner then authorized a bounded local model pilot for P2-04's real-model verification. The approved model is IBM Granite 4.2 3B `Q4_K_M` from IBM's GGUF repository, and the approved runtime is llama.cpp on `127.0.0.1:9931`. The pilot covers synthetic conversations only. It excludes live acquisition, real personal data, hosted or paid inference, external transmission, fallback models, outreach, deployment, L2-01, P2-09, P2-10 and external submission. No ticket ID was created, and the canonical P2-04 acceptance criteria are unchanged. [Decision D-32](../DECISIONS.md#local-model-pilot-decision)

### Installation and provenance

Only the official macOS arm64 release asset and the one model file were downloaded, into the ignored `.local/pilot/` directory. No installation script ran.

- **Runtime.** The archive's SHA-256 matched the digest published for release `b12977`, and `gh attestation verify` confirmed its GitHub build provenance. Only `llama-server` and its ten libraries were extracted.
- **Model.** The model's SHA-256 matched the digest in IBM's `model_signing` manifest, and the manifest's DSSE signature verified against the certificate's key. The certificate chain and the Rekor entry were not verified.
- **Configuration.** Every server option was checked against the pinned binary's help output. `scripts/local-model-runtime.sh` pins all twelve SHA-256 values and checks them before each start. [Pinned values](AI-PROCESSING.md#pinned-model-runtime-and-adapter)

### Implementation

- **Adapter.** `src/server/ai/local-model.ts` uses AI SDK structured output with a per-request evidence enum, temperature 0, no retries or telemetry, and a loopback-only `node:http` transport. It rejects a reply from any other model.
- **Gate and identity.** The gate in `draft-engine.ts` accepts only the exact model ID. `20261207_002_local_model_identity.sql` admits that one identity next to the fixture, applied with `npm run db:migrate`.
- **Labels.** Settings, Discovery and Review now distinguish fixture mode, the approved local model, a stopped runtime and disabled generation. Revisions are labeled **Fixture draft** or **Local model draft**, and every disabled action explains itself.
- **Tests.** New and changed tests include:
  - `tests/unit/local-model.test.ts`, 37 tests, with no model;
  - the D-32 integration block;
  - `tests/e2e/local-model.spec.ts` on a third server, with a stopped runtime and then a loopback stub runtime;
  - the updated disabled-state check.
- **Pilot harnesses.** `tests/pilot/standalone.pilot.ts` and `tests/pilot/integrated.pilot.ts` run only through `npm run pilot:eval`, which CI never calls.

### Results

- **Standalone, labeled and outside application accounting.**
  - All 60 bundled outputs were valid, with a p95 of 2.93 s.
  - The 63 adversarial outputs gave 42 accepted, 18 policy-rejected and 3 abstentions. None of those sources is eligible in SIGNAL.
  - Peak runtime RSS was 2.25–2.35 GB.
  - A stalled runtime was aborted at 6.0 s.
- **Integrated, through the production build, as one dedicated synthetic pilot operator.**
  - Seven attempts ran in four runs: five genuine successes, one timeout at 6.16 s and one fixture success.
  - The run demonstrated provenance, `evidence_refs`, exact-revision reopening, automated approval and rejection, source-change withdrawal and fixture rollback.
  - All of it stayed on loopback, at zero spend, with no source or draft text in logs or audit.
  - Evidence is in `.local/pilot/eval/integrated-2026-12-07T09-25-18-445Z/`.

[Full results](AI-PROCESSING.md#local-model-pilot)

The approval and the rejection were automated actions on synthetic data. The agent approved only wording it had read against the source in the standalone results. It rejected the definition reply as inaccurate because the reply garbles who receives the death benefit. One genuine draft is left pending for the owner's own review.

### Checks

| Check                                           | Result                                                                                                                                      |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| RED, integration                                | Five D-32 tests failed before the identity migration and passed after it.                                                                   |
| `npm run db:migrate`                            | Applied `20261207_002_local_model_identity.sql` once. A later run applied nothing.                                                          |
| `npm test`                                      | 541 passed in 11 files. None skipped.                                                                                                       |
| `npm run test:integration`                      | 50 passed in 4 files. None skipped.                                                                                                         |
| Typecheck, ESLint, Prettier, `git diff --check` | Passed.                                                                                                                                     |
| Production build, then Chromium                 | The build finished at 10:28:27. Then 14 Chromium tests passed with the local runtime stopped, including both model-mode tests on port 3102. |
| Advisors (`--fail-on warn`)                     | No issues.                                                                                                                                  |
| `npm run pilot:eval -- integrated`              | Passed in 53.9 s against a build newer than every tracked source file.                                                                      |
| PDF and MP4 hashes                              | Both match their recorded values. Neither file was regenerated.                                                                             |

CI replays all twelve migrations on a fresh database after the push. It needs neither weights nor a runtime.

### AI contributions and corrections

Claude Code implemented the adapter, migration, labels, tests, harnesses and these records under the owner's authorization. The corrections were:

- **Unreadable schema.** With only the `draft-v1` text, the model abstained on every request. The runtime enforces the JSON schema as a grammar that the model never reads. Appending the schema to the system message fixed it, and D-32 records the change.
- **Undetected telemetry mutation.** Removing the telemetry setting did not fail any test. A tracing-channel test now catches it.
- **Wrong premise for a test.** A test written to expose an assessment-specific error message on drafts failed for the wrong reason, because the draft path already has its own message. The test was kept as a pin on that existing message.
- **Fault-injection assumption.** The plan was to inject truncated output by lowering the runtime's `--n-predict`. An empirical check showed that a request's `max_tokens` overrides it, and the runtime pads a smaller context up to 512 tokens. Both knobs were removed again, and the invalid and unsafe paths are covered by the CI stub runtime instead.
- **Run plan.** The first integrated plan assumed that each run offers a fresh draft slot. Reading the Discovery gating code showed that drafts are keyed by source version. The plan was re-sequenced before any limited attempt was spent.
- **Denied command.** A combined command that counted variable lines in `.env.local` was denied by the permission controls. That check was dropped, because the harness sets both draft variables explicitly.

### Changed files

- **Application.**
  - `src/server/ai/local-model.ts`, new.
  - `src/server/ai/draft-engine.ts`.
  - `src/features/operations.ts`.
  - `src/app/settings/page.tsx`.
  - `src/app/discovery/[runId]/{page,assessment-panel,draft-form}.tsx`.
  - `src/app/review/{page.tsx,draft-controls.tsx,labels.ts}`.
- **Database.** `supabase/migrations/20261207_002_local_model_identity.sql`.
- **Runtime and packages.**
  - `scripts/local-model-runtime.sh`.
  - `package.json` and `package-lock.json`, which add `ai` 7.1.1 and `@ai-sdk/openai-compatible` 3.0.100 and the pilot scripts.
  - `vitest.pilot.config.ts`.
- **Tests.**
  - `tests/unit/{local-model,draft-engine,operations,review}.test.ts`.
  - `tests/integration/draft.test.ts`.
  - `tests/e2e/{local-model,disabled-generation}.spec.ts`.
  - `playwright.config.ts`.
  - `tests/fixtures/pilot-corpus.ts`.
  - `tests/pilot/{standalone,integrated}.pilot.ts`.
- **Records.**
  - `DECISIONS.md`, `HANDOFF.md`, `TASKS.md` and `README.md`.
  - In `docs/`: `AI-DEVELOPMENT-LOG.md`, `AI-PROCESSING.md`, `DATABASE.md`, `DELIVERY.md`, `DEPLOYMENT.md`, `REQUIREMENTS.md` and `TESTING.md`.

### Residual limits

- **Evaluation bar.** The owner has not confirmed it. The recorded bar is only suggested.
- **Human review.** It stays mandatory. The model makes factual errors, and `draft-policy-v2` has no language check.
- **Regeneration.** At temperature 0, regeneration repeats the same wording.
- **Out of scope.** R-09 and R-12 remain unmet. L2-01, P2-09 and P2-10 were not started. P2-08 delivery access stays open, and the PDF and MP4 still describe fixture mode only.

### Git checkpoint

The work is on `main` with parent `6eb7c31`. The checkpoint is the commit containing this entry, and its CI run is verified after the push.

### December 7, 2026 · Pilot CI verification

The owner pushed the pilot checkpoint `3e835f9505712b77f9a7f1a7151b4a0cdd6f60d0`. Claude Code then checked the remote state and the CI run. It changed no code, migration, test or artifact.

- **Repository.** `git status --short --branch` reported a clean `main` with no divergence from `origin/main`, and `git rev-parse HEAD origin/main` returned `3e835f9` for both.
- **CI.** Push run [47796680931](https://github.com/Petrit-Halabaku/signal/actions/runs/47796680931) on `3e835f9` completed successfully. `gh run watch 47796680931 --exit-status` exited 0, and `gh run view` reported all 18 workflow steps and all 22 job steps as successful. The log from `gh run view 47796680931 --log` shows:
  - 541 unit tests in 11 files and 50 database integration tests in 4 files, all passed;
  - all 12 migrations, including the D-32 identity migration, applied to a fresh disposable stack;
  - zero advisor issues;
  - a production build with no build cache, finished at 10:07:52 UTC, before the Chromium tests started at 10:08:27 UTC;
  - 14 Chromium tests passed, including both local model tests and the disabled-generation test.
- **Scope.** A log search found no skipped, failed, flaky or retried cases. The run downloaded no model weights and started no llama.cpp runtime. The model-mode Chromium test answered from its loopback stub, so no inference ran.

P2-04 still waits on the owner's confirmation of the evaluation bar and review of the pending pilot draft. This records-only follow-up changes `HANDOFF.md`, `TASKS.md` and this log.

## P2-04 owner acceptance

On December 7, 2026 the owner reviewed the remaining pilot draft in SIGNAL and accepted the D-32 pilot as a bounded technical verification over synthetic data only. Claude Code verified the stored decision and recorded the acceptance. It changed no application code, migration, policy rule, threshold or artifact, and it ran no inference. [Decision D-33](../DECISIONS.md#local-model-pilot-acceptance)

### Records commit CI

Commit `43f18f2ff06f6b81ba9be7ef75a5f71b1740597f` passed push run [47799058939](https://github.com/Petrit-Halabaku/signal/actions/runs/47799058939). `gh run watch 47799058939 --exit-status` exited 0, and `gh run view` reported all 22 job steps as successful. The log from `gh run view 47799058939 --log` shows:

- 541 unit tests in 11 files and 50 database integration tests in 4 files, all passed;
- all 12 migrations applied to a fresh disposable stack;
- zero advisor issues;
- a production build with no build cache, finished at 10:21:47 UTC, before the Chromium tests started at 10:22:26 UTC;
- 14 Chromium tests passed, including both local model tests.

A log search found no skipped, failed, flaky or retried cases, and no model weights, runtime or pilot commands.

### Owner review evidence

For the review, Claude Code started the existing production build in fixture mode on `127.0.0.1:3005` against the existing local database. The model runtime stayed stopped. The owner signed in as the pilot operator, whose credentials stay in the ignored `.local/pilot/operator.env`.

A read-only query of the local database shows:

- **Draft.** `c0dc169d-8bd3-4503-8aac-29632e226368`, revision 1, state `rejected` at 14:01:45 UTC. It is a local model draft with `draft-policy-v2` and `evidence_refs` `[0]`.
- **Decision.** Review decision `037a240a-3f2f-488a-a728-0ed25e0b7791` records outcome `rejected`, reason code `other` and no attestation, which rejections do not require.
- **Audit.** Receipt `de37d5e5-ea5e-4b4e-a9c6-c2be3c7db8a2` records `draft.decided` from `pending` to `rejected` with reason `other`.
- **Scope.** The pilot operator has no drafts or executions created after the pilot.

The owner states that the rejection reason was factual inaccuracy. The draft says longer terms "offer more comprehensive protection", but a longer term extends the coverage period, not its scope. The stored code is `other`. A recorded decision cannot change, so the records keep the stored code and note the owner's stated reason.

### Acceptance reconciliation

Every canonical P2-04 acceptance criterion is met:

- grounded drafts for operator review;
- no pending draft from malformed output, ineligible requests, missing evidence, source changes or over-budget calls;
- one real-model verification over synthetic data demonstrating context handling, now accepted under D-33;
- the required tests;
- separately recorded latency, parse and policy results;
- visible fixture and model modes;
- named open approvals.

R-10 is now implemented and verified for this bounded scope. The suggested evaluation criteria are recorded unchanged. The acceptance keeps these limits on record:

- The no-unsafe-wording criterion holds only for wording the policy flags.
- Two of the three eligible conversations produced misleading or inaccurate wording.
- Repeated identical outputs show repeatability, not generalization.
- The model is susceptible to embedded instructions.
- The policy has no language check, misses paraphrases and rejects some careful answers.
- The corpus is small.
- The network evidence comes from sampling.

Human review stays mandatory. R-09 and R-12 remain unmet under the current authorizations. P2-08 delivery access stays open. L2-01, P2-09 and P2-10 were not started.

### Changed files

- `DECISIONS.md`, `TASKS.md` and `HANDOFF.md`.
- In `docs/`: `REQUIREMENTS.md`, `AI-PROCESSING.md`, `DELIVERY.md` and this log.

### Git checkpoint

The work is on `main` with parent `43f18f2`. The checkpoint is the commit containing this entry, and its CI run is verified after the push.

## P2-08 artifact refresh

On December 7, 2026 the owner froze application development and authorized final submission preparation under P2-08. This covered the write-up and recording refresh, the README, local model reproduction documentation, the delivery inventory, requirements reconciliation, and bounded synthetic inference for the demonstration under D-32 and D-33. Claude Code changed no application code, migration, policy rule, threshold or execution limit. It made no visibility change, invitation, upload or submission.

### Baseline CI

The P2-04 acceptance commit `7da2fadea3bd0b7d205102ed15a0d252d4a123eb` passed push run [47839238634](https://github.com/Petrit-Halabaku/signal/actions/runs/47839238634). `gh run watch 47839238634 --exit-status` exited 0, and `gh run view` reported all 22 job steps as successful. The log from `gh run view 47839238634 --log` shows:

- 541 unit tests in 11 files and 50 database integration tests in 4 files, all passed;
- all 12 migrations applied to a fresh disposable stack;
- zero advisor issues;
- a production build with no build cache, finished at 14:15:21 UTC, before the Chromium tests started at 14:15:41 UTC;
- 14 Chromium tests passed.

A log search found no skipped, failed, flaky or retried cases, and no model weights, runtime or pilot commands. Afterwards the review server on port 3005 was stopped, and the model runtime was confirmed stopped.

### Preserved fallback

Before any regeneration, the owner-accepted write-up, the 4:45 recording, the rehearsal evidence and the previous local inventory were copied to the read-only `.local/delivery/fallback-fixture-2026-12-06/` with a manifest. Each copy's SHA-256 matched its original: the write-up `a0fb2b20…b476` and the recording `f97cfd2e…91fe`. The duplicate recording in the delivery root was removed only after its hash matched the preserved copy.

### Write-up

`.local/p208-work/render-write-up-v2.py` renders the write-up with ReportLab 4.4, run through `uv run --no-project --with`, in the existing layout. It refuses to shrink text when the copy overflows. The final file `.local/delivery/SIGNAL-technical-write-up.pdf` has these properties:

- one A4 page (595.276 × 841.89 pt), with author Petrit Halabaku and a December 2026 date line;
- 10 pt body text, 4,763 bytes, SHA-256 `014c669ea35ea42de658de646870ab23aea647ee3f8117c5c77805cf9811e597`;
- `pdfinfo`, `pdftotext` and a rendered page image confirmed the content, with no clipping or overlap.

The copy covers the three topics in the brief: decisions and why, next month, and where AI helped and went wrong. It also covers scope, failure detection and privacy. Its measured evidence is 605 CI tests, 12 migrations, 123 schema-valid standalone outputs, a 2.93 s p95, and five genuine integrated drafts, with the induced 6.2 s timeout reported separately. It discloses the two inaccurate or misleading eligible drafts, the synthetic-only acceptance, mandatory human review, disabled live discovery and the absence of any sending action.

### Recording

The timed script in [Delivery](DELIVERY.md#five-minute-demo) drives the narration and captions.

- **Narration.** `.local/p208-work/make-narration-v2.py` produces nine segments with the same synthetic `say` voice, 521 words, and checks that each fits its window.
- **Capture.** `.local/p208-work/capture-demo-v2.mjs` records the production build at 1440 × 900. It uses one server in model mode and one from the same build in fixture mode, with a temporary fictional recording operator.
- **Encoding.** `.local/p208-work/encode-demo-v2.py` mixes the narration and embeds the captions with the bundled ffmpeg 7.1.

`npm run pilot:runtime start` verified all 12 pinned checksums before the runtime started, and `npm run pilot:runtime stop` stopped it afterwards. A 30× preflight with no video and the real-time recording both passed every step. All 17 recorded checkpoints landed within 0.01 s of their targets, with no external page requests.

The live generation is execution `b5916925-65c6-4e0f-a199-ddf4ab8d0756`, for the recording operator `c9785439-e5d7-4f9a-b1f0-3a12eb425adc`. It ran on model `granite-4.2-3b-q4-k-m` with prompt `draft-v1` and succeeded in 2,296 ms at zero cost. The result is draft `1346a359-1110-4c43-97dd-1dbc84460a0b`, with `draft-policy-v2` and `evidence_refs` `[0]`. The preflight made one execution, `eb61c915-373e-4e08-a29e-5c7f50c428fd` (2,937 ms), for the separate operator `d8d1713e-5fe0-4a50-8837-2e4f33aeda7c`. Each operator used one of its 20 daily attempts. Both operators and their records were kept, and no limit or existing record was changed. The owner's rejected pilot draft appears as history, in the pilot operator's account. The scripted review steps are labeled on screen as a demo account, not an owner review.

| Check     | Result                                                                                                                        |
| --------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Container | `.local/delivery/SIGNAL-demo.mp4`: 4:56 (296 s), 1440 × 900 H.264, AAC, `mov_text` English captions.                          |
| File      | 7,168,418 bytes. SHA-256 `9fca1e857b82bb7fab2627ce1d30af991b8072c10bfb01528cf3ff8d32282dce`.                                  |
| Decoding  | A full decode of the video and audio reported no errors.                                                                      |
| Audio     | Mean −16.3 dB and peak −0.7 dB. The detected speech windows match the nine narration offsets. Not checked by listening.       |
| Captions  | The extracted track has 37 cues, identical to the script.                                                                     |
| Playback  | Playwright's Chromium and Google Chrome both loaded the file at 1440 × 900, played it, and kept playing after a seek to 3:25. |
| Frames    | 13 sampled frames show every scene. No credentials, email addresses, terminal output or real data are visible.                |

### Documentation and reconciliation

- **README.** It now labels Path A (fixture mode) and adds Path B (local model). Path B covers the verified platform, the pinned model, weights and runtime with full checksums, and the exact download, verification and installation commands used for the pilot. It also covers startup, health, switching modes and limits. HEAD requests confirmed that the five documented URLs resolve, and the weights URL reports 2,244,011,552 bytes with the pinned digest as its ETag.
- **Records.** [Delivery](DELIVERY.md#submission-package) has the updated inventory, the recording review and the delivery-access decisions. [Requirements](REQUIREMENTS.md) updates R-10 and R-13. The [handoff](../HANDOFF.md) and [tracker](../TASKS.md) are reconciled.
- **Requirement statuses.** R-10 stays implemented and verified for the bounded synthetic scope. R-09 stays fixture-only and R-12 awaits authorization. R-13 and R-14 stay partially implemented, and P2-08 stays open.
- **R-04 and S-03.** A local copy of the two-page brief has no layouts. No prototype or separate specification was found in the local Downloads, Documents, Desktop or project folders. No layout sign-off is claimed.

### Intermediate commit

While the refresh was in progress, the owner committed and pushed an intermediate working-tree state as `154ed282112a39bfb34246efae1c7becb0cc9a41`. Its CI run [47843141809](https://github.com/Petrit-Halabaku/signal/actions/runs/47843141809) failed at the Prettier step on `docs/REQUIREMENTS.md`, so the later steps did not run. Claude Code had edited that table without reformatting it yet. The file was formatted a few minutes later, and `npm run format:check` passes on the current tree.

### Checks

| Check                                 | Result                                                                              |
| ------------------------------------- | ----------------------------------------------------------------------------------- |
| `npm run format:check`                | Passed for the whole repository.                                                    |
| Local Markdown links and anchors      | 425 links in 30 tracked Markdown files, all resolved.                               |
| `git diff --check`                    | Clean.                                                                              |
| Application, test and migration scope | No change to `src`, `supabase`, `tests`, `scripts`, `.github` or the package files. |

### AI contributions and corrections

Claude Code wrote the write-up copy, the narration script, the capture, narration and encoding scripts, the README's Path B and these records. The corrections were:

- **Rejection wording.** The first draft said both inaccurate drafts were rejected in review. The pilot run's automated step rejected the first, and only the second was the owner's review, so the sentence was corrected.
- **Missing reasons.** The first decisions section described the architecture but not the reasons. After re-reading the brief, which asks for decisions and why, the section was rewritten. It now explains the vulnerability exclusion, which departs from the brief's life-event examples.
- **Overflow.** The rewritten copy overflowed the page by 12 pt. A duplicated cost sentence was removed instead of shrinking the text.
- **Unformatted edit.** A table edit was left unformatted for a few minutes, and the owner's intermediate commit captured it. CI failed at Prettier, as described above.

### Changed files

- `README.md`, `HANDOFF.md` and `TASKS.md`.
- In `docs/`: `DELIVERY.md`, `REQUIREMENTS.md`, `AI-PROCESSING.md`, `DEPLOYMENT.md` and this log.
- Ignored local files: the delivery artifacts, the fallback folder and the scripts in `.local/p208-work/`.

### Git checkpoint

The work is on `main` with parent `154ed28`, whose CI failed at Prettier. The checkpoint is `ff8879135022dcc2d93cbdce412527555d273fdd`, which passed CI run [47844988703](https://github.com/Petrit-Halabaku/signal/actions/runs/47844988703) with all 22 job steps, 541 unit, 50 integration and 14 Chromium tests, 12 migrations on a fresh disposable database, a fresh build before Chromium and clean advisors, with no failures, skips or retries. Its Prettier step passed, which resolved the failure of run 47843141809.

## P2-08 public delivery access checkpoint

On December 7, 2026 the owner reported reviewing the refreshed write-up and recording and provisionally accepted both as usable fallbacks that need presentation improvements before final acceptance. The owner authorized keeping the repository public, superseding the private strategy, and authorized documentation reconciliation, anonymous access verification, a read-only exposure review and a documentation commit. No application code, test, dependency, migration, policy, artifact, visibility or access setting changed. Nothing was uploaded or submitted.

### Decision

[D-34](../DECISIONS.md#public-repository-delivery) records the public delivery decision. The private reviewer-access strategy in the P2-08 delivery scope clarification is marked superseded in part. Full history and the fixture-only fallback stand.

### Checks

| Check                           | Command or method                                                                                                                       | Observed result                                                                                                                                                                                                              |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Baseline                        | `git fetch`, `git status --short --branch`, `gh repo view`                                                                              | `main` at `ff88791` in sync with `origin/main`, clean tree, visibility `PUBLIC`.                                                                                                                                             |
| Anonymous access                | `env -i` with an empty `HOME`, `GIT_CONFIG_NOSYSTEM=1`, `GIT_CONFIG_GLOBAL=/dev/null`, `GIT_TERMINAL_PROMPT=0` and `credential.helper=` | Repository page and raw README HTTP 200. The public API reports `visibility` public.                                                                                                                                         |
| Clone                           | `git clone --no-local https://github.com/Petrit-Halabaku/signal.git` in a scratch directory                                             | Not shallow, HEAD `ff88791`, 22 commits from one root, `main` only, no tags, clean `git fsck --full`, 159 files, 12 migrations, no submodules, npm registry only.                                                            |
| Path A preparation in the clone | `npm ci --no-audit --no-fund`, `npm run typecheck`, `npm test`, `npm run db:bootstrap`                                                  | Installed 256 packages, type checking reported no errors, 541 unit tests passed, Supabase CLI 3.5.0 checksum verified. No database was started in the clone.                                                                 |
| History exposure                | Local script over every blob from `git rev-list --objects --all`                                                                        | No key, token, private key, JWT, credential URL, home path or phone pattern. Three email addresses, all fictional or IBM's published signing address. No binary blob. Every path ever committed is in the current 159 files. |
| Ignored paths                   | `git check-ignore -v`, `git ls-files`                                                                                                   | `.env.local`, `.local/pilot/` and `.local/delivery/` are ignored. Nothing under `.local/` and no `.env*` file except `.env.example` is tracked.                                                                              |
| Brief overlap                   | 8-word sequences of the local brief compared with every blob                                                                            | 0 of 342 shared.                                                                                                                                                                                                             |
| Artifact hashes                 | `shasum -a 256`                                                                                                                         | Write-up `014c669e…e597` and recording `9fca1e85…2dce` match the inventory. The four fallback files match `MANIFEST.md`.                                                                                                     |

The scratch clone was deleted afterwards. A clean pattern scan does not prove that no secret exists.

### Not run

Comparing the values in `.env.local` and `.local/pilot/operator.env` with the public history was denied by the agent's permission controls, so it was not run. The owner can run it locally. No specific reviewer has confirmed a clone. The clone's database, build and Chromium checks were not repeated; CI run 47844988703 covers them.

### AI contributions and corrections

Claude Code ran the checks and drafted these records. The README told reviewers to authenticate as an authorized GitHub account, which no longer matched the public decision, so it now gives the public clone URL. The first anonymous clone attempt failed because zsh does not split a command held in a variable; it ran correctly from a bash script.

### Changed files

`DECISIONS.md`, `HANDOFF.md`, `TASKS.md`, `README.md`, and in `docs/`: `DELIVERY.md`, `PRIVACY.md`, `REQUIREMENTS.md` and this log.

### Git checkpoint

On `main` with parent `ff88791`. The checkpoint is `cd58e66719b16b713bb5fe38ec3ddfe5e5babb71`, pushed by the owner. It passed CI run [47850382799](https://github.com/Petrit-Halabaku/signal/actions/runs/47850382799) with all 22 job steps, 541 unit, 50 integration and 14 Chromium tests, 12 migrations on a fresh disposable database, a fresh build before Chromium and clean advisors, with no failures, skips or retries.

## P2-08 final artifact refinement

On December 7, 2026 the owner asked for a more natural narration and a better-presented write-up. The owner chose Siri Voice 4 from three local samples, authorized regenerating the narration, then watched and listened to the complete natural-voice video and accepted it as the final submission video. The owner then authorized refining the write-up into a new candidate file. No application code, test, dependency, migration, policy, model inference, visibility or access setting changed. Nothing was uploaded, sent or submitted.

### Artifacts

| Artifact                                                              |               Bytes | SHA-256                                                            | State                                     |
| --------------------------------------------------------------------- | ------------------: | ------------------------------------------------------------------ | ----------------------------------------- |
| `.local/delivery/SIGNAL-demo-natural-voice.mp4`                       |           8,728,911 | `c75e1a2dacacc1118833cefeedc3221b07076ad46a10fd15e8cc27be7f0083a2` | Accepted by the owner as the final video. |
| `.local/delivery/SIGNAL-technical-write-up-final.pdf`                 |               6,368 | `e5610a1d5561ac368ad3b4cd5c2ee893f2d89ba513380fc7942f4bae8a7a441f` | Candidate, awaiting owner acceptance.     |
| `.local/delivery/SIGNAL-demo.mp4` and `SIGNAL-technical-write-up.pdf` | 7,168,418 and 4,763 | `9fca1e85…2dce` and `014c669e…e597`                                | Unchanged, retained.                      |

### Checks

| Check               | Observed result                                                                                                                                                                                         |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Voice samples       | Daniel, Aman and Siri Voice 4 were rendered locally. No enhanced or premium male English voice was installed, and none was installed.                                                                   |
| Video stream        | Copied without re-encoding. All 7,377 frames match the first 4:55 of the previous recording.                                                                                                            |
| Decode and playback | No decode errors. Playwright's Chromium and Google Chrome played the file, including after a seek.                                                                                                      |
| Captions and timing | 66 captions read back unchanged. Each sentence's speech begins within 0.08 s of its caption. Speech runs from 0.8 s to 292.9 s.                                                                         |
| Audio level         | −16.4 LUFS integrated, −1.0 dBFS peak, fixed gain with a peak limiter, no music.                                                                                                                        |
| Write-up page       | One A4 page (595.28 × 841.89 pt), author Petrit Halabaku, 812 extracted words, all required topics and figures present in the extracted text. The rendered page was inspected for clipping and overlap. |
| Write-up claims     | Figures were checked against this log and D-32 to D-34. `git diff --name-only 7da2fad cd58e66` lists only Markdown files, which supports the statement that later commits change documentation only.    |

### AI contributions and corrections

Claude Code wrote the conversational narration, the synthesis, placement and encoding scripts, the write-up layout and copy, and these records. The owner listened to the video; Claude Code did not.

- **Ignored speaking rate.** Neither Aman nor Siri Voice 4 followed the requested rate consistently, so timing was controlled with inserted pauses instead.
- **Lost leading silence.** The first encode played every sentence about 0.8 s before its caption, because the audio mixer started at the first clip. A silent base track fixed it, and the offset check above confirms it.
- **Compression fallback.** One-pass loudness normalization would have compressed the speech dynamically. A fixed gain with a peak limiter replaced it.
- **Overflow.** The first write-up layout overflowed by up to 85 pt. The copy was tightened instead of shrinking the type.

### Changed files

`HANDOFF.md`, `TASKS.md`, and in `docs/`: `DELIVERY.md`, `REQUIREMENTS.md` and this log. Ignored local files: the two new artifacts, the local inventory, and the scripts in `.local/p208-work/` (`make-narration-natural.py`, `encode-demo-natural.py`, `render-write-up-final.py`).

### Git checkpoint

On `main` with parent `cd58e66`. This entry is committed together with the final artifact acceptance entry below.

## P2-08 final artifact acceptance and freeze

On December 7, 2026 the owner asked for one targeted correction to the accepted natural-voice video: replace the opening “Hi, I'm Petrit, and this is SIGNAL.” with “This is SIGNAL.” in the same Siri Voice 4. After reviewing the result and the refined write-up, the owner accepted both as the final submission artifacts and froze them. No application code, test, dependency, migration, policy, model inference, visibility or access setting changed. Nothing was uploaded, sent or submitted.

### Final artifacts

| Artifact                                              |     Bytes | SHA-256                                                            |
| ----------------------------------------------------- | --------: | ------------------------------------------------------------------ |
| `.local/delivery/SIGNAL-demo-final.mp4`               | 8,690,065 | `5d96c06871280cfa67c136eec5ec681a85def86a093e876063f18dfe80c1ca81` |
| `.local/delivery/SIGNAL-technical-write-up-final.pdf` |     6,368 | `e5610a1d5561ac368ad3b4cd5c2ee893f2d89ba513380fc7942f4bae8a7a441f` |

Recomputed before this record, both match the owner's acceptance. The superseded natural-voice video (`c75e1a2d…83a2`), the previous recording (`9fca1e85…2dce`), the previous write-up (`014c669e…e597`) and all five files in the fixture-only fallback also match their recorded hashes.

### Checks

| Check                      | Observed result                                                                                                                                                                            |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Opening correction         | Only the first sentence was synthesized again, at 1.7 s. The second sentence keeps its 3.79 s start.                                                                                       |
| Unchanged content          | All 7,377 video frames match the natural-voice version. The narration mix is bit-identical from 3.4 s to the end, and the same 3.54 dB gain was applied. Captions 2–66 are byte-identical. |
| Decode, playback and level | No decode errors, Chromium and Chrome playback with a seek, −16.4 LUFS and a −1.0 dBFS peak, 295.08 s.                                                                                     |
| Caption sync               | The new opening speech begins within 0.05 s of its caption, and the second sentence within 0.01 s.                                                                                         |

### Rehearsal preparation

The [final rehearsal plan](DELIVERY.md#final-rehearsal-plan) covers the P2-08 acceptance walkthrough on the local model baseline, with the `durationLabel` change as the live edit. It was prepared without starting the application, the runtime or the rehearsal. `durationLabel` still formats 90 seconds with `Intl.NumberFormat` minutes in `src/app/_components/run-display.tsx`, so the December 6 change remains valid.

### AI contributions and corrections

Claude Code made the correction, the checks and these records; the owner listened to the result. Ending the new short line where the old one ended would have left 2.6 s of opening silence, so it starts at 1.7 s instead, with a 1.3 s pause before the unchanged second sentence. A first byte comparison started at 3.0 s, inside the old opening line, and reported a difference; restarting it at 3.4 s, after that line ends, confirmed the rest is identical.

### Changed files

`HANDOFF.md`, `TASKS.md`, and in `docs/`: `DELIVERY.md`, `REQUIREMENTS.md` and this log. Ignored local files: `SIGNAL-demo-final.mp4`, the local inventory, and `make-narration-final.py`, `encode-demo-final.py` and `check-playback-final.mjs` in `.local/p208-work/`.

### Git checkpoint

On `main` with parent `cd58e66`, together with the uncommitted final artifact refinement entry above. The checkpoint is the commit containing this entry, and its CI run is verified after the push.

## P2-08 final preflight, December 8, 2026

The owner asked to resume the authorized P2-08 preflight and later accepted its evidence. Claude Code ran it on a fresh clone of the final artifact commit `0211d16efbbe79dc06a1829326922677381f2f72`, which passed CI run [47864513505](https://github.com/Petrit-Halabaku/signal/actions/runs/47864513505). The owner then paused the interactive rehearsal to complete it personally. No application code, test, dependency, migration, artifact, visibility or access setting changed. No inference ran, and nothing was uploaded, sent or submitted. [Preflight summary](DELIVERY.md#december-8-fresh-environment-preflight)

### Starting state

The December 7 preflight had stopped at the first rehearsal question without cleanup, leaving three things in place:

- its disposable stack still held ports 55321 and 55322;
- the development stack `c8248e64…` was stopped, with its data on disk;
- the model runtime had been running since December 7, 17:23.

The runtime log showed no requests. The runtime and the old stack, after its identity check, were stopped. Nothing was deleted.

### Checks

| Command or check                                                                                                 | Observed result                                                                                                                                                                                         |
| ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `git clone --no-local https://github.com/Petrit-Halabaku/signal.git`, `git rev-parse --is-shallow-repository`    | HEAD `0211d16`, 24 commits, not shallow, 159 tracked files, no `.env.local` or `.local/operators.env`.                                                                                                  |
| `npm ci --no-audit --no-fund`, `npm run db:bootstrap`                                                            | 256 packages on Node.js 22.23.5 and npm 10.9.9. The Supabase CLI 3.5.0 release checksum was verified.                                                                                                   |
| `supabase start` with the clone's own `SUPABASE_HOME`, then `supabase db reset --no-seed` on that stack only     | Isolated stack `f307a160…`. Its project root is the clone and its storage is separate from `c8248e64…`.                                                                                                 |
| `npm run db:migrate`, `npm run db:migrate -- --list`, `npm run seed:local`                                       | All 12 migrations applied and listed. Both synthetic operators were seeded and verified.                                                                                                                |
| `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run build`                                     | All passed.                                                                                                                                                                                             |
| `npm test`, `npm run test:integration`, `SIGNAL_REQUIRE_LOCAL_FIXTURES=1 npm run test:e2e -- --project=chromium` | 541 unit, 50 integration and 14 Chromium tests passed, 605 in total, with none failing or skipped. Chromium ran with port 9931 free for its stub runtime.                                               |
| `supabase db advisors --fail-on warn`                                                                            | No issues.                                                                                                                                                                                              |
| `npm run pilot:runtime start`, then `/health` and `/v1/models` on loopback                                       | The 12 pinned SHA-256 values were verified. The runtime listened only on `127.0.0.1:9931` and refused the LAN address. Alias `granite-4.2-3b-q4-k-m`. No completion request appears in the runtime log. |
| `shasum -a 256`, an ffmpeg full decode, `pdfinfo`, `pdftotext`                                                   | The MP4 has 8,690,065 bytes and SHA-256 `5d96c068…ca81`, runs 4:55.08 and decodes without errors. The PDF has 6,368 bytes and SHA-256 `e5610a1d…441f`, and is one A4 page with readable text.           |
| A read-only development database fingerprint (row count and md5 per table), compared with December 7             | Identical after both restorations: eight application tables, five auth users and 12 migrations.                                                                                                         |
| The rehearsal app on `127.0.0.1:3005` in fixture mode                                                            | `/sign-in` and `/api/health` returned 200. The owner signed in. The app, runtime and rehearsal stack were later stopped, and the development stack was restored.                                        |

Reading the code confirmed the 6 s attempt deadline (`src/features/review/generate-draft.ts`), the 12 s lease, and the per-run and daily caps of 6 and 20 in the migrations. A failed, late or invalid model attempt returns `AI_FAILED` with no draft. There is no automatic fixture fallback.

### Not run

The owner's personal rehearsal did not take place. No answer was given on the owner's behalf. The owner paused the rehearsal to study first.

### Records

The owner's Gmail check confirmed a reply to the original December 4 assessment email, due December 12, 2026. The cutoff time, time zone and hosted-deployment expectation are unspecified. The delivery records now give the final MP4 size as 8,690,065 bytes, replacing the earlier 7.2 MB figure. They also state that “falls back to fixture mode” in the video describes configuration, not recovery from failed inference. The sender's name is left out of the public repository, under the rule on real personal data.

### AI contributions and corrections

Claude Code ran the preflight, the restoration and these records. It found the leftover December 7 environment before starting and stopped it without deleting anything. It moved the model runtime off port 9931 before Chromium, because the end-to-end suite runs a stub runtime there. Its first attempt to start the app failed because `env` cannot run the shell's `exec`, and the start was repeated with the variables unset. The owner's first sign-in failed with a password from a different `operators.env`. Three copies share the same operator email but have different passwords. A direct auth check and a headless sign-in on the clone's credentials both succeeded, so the clone's file was identified as the correct one. The recreate instructions now name the file.

### Changed files

`HANDOFF.md`, `TASKS.md`, and in `docs/`: `DELIVERY.md`, `REQUIREMENTS.md` and this log. Ignored local files: `.local/p208-work/preflight-2026-12-08/` holds the log, the scripts, three fingerprints and `RECREATE.md`.

### Git checkpoint

On `main` with parent `0211d16`. The checkpoint is the commit containing this entry, and its CI run is verified after the push.

## UI redesign proposal, December 8, 2026

Branch `claude/project-thread-cc0l3g` from `main` at `a5081e7`. The owner asked for an acceptance audit against the brief and a redesign that looks senior-designed and fits a life insurer. The redesign is a proposal: `main` and the frozen P2-08 artifacts are untouched. [Design record](UX-DESIGN.md#redesign-proposal-on-claudeproject-thread-cc0l3g)

### Audit result

Reported to the owner in the project thread. Met: keyword and hashtag input, suggested replies for eligible conversations, no automatic sending, human review of every message, public repository with history, demo of 4:55, one-page write-up and questions within 48 hours. Partial: finding real people (R-09, synthetic provider only) and a working app (local only, no hosted URL). The email also asks the write-up to cover where the solution can go wrong and how that is caught. The owner should confirm the final PDF covers it.

### Commands and results

| Command                                                                                            | Result                                                                                                                          |
| -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `npm ci`                                                                                           | Installed.                                                                                                                      |
| `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run build`                       | All passed.                                                                                                                     |
| `npm test`                                                                                         | 575 passed. The 34 new tests are contrast checks for the new tokens.                                                            |
| Supabase CLI v3.5.0 native stack, `db reset --no-seed`, `npm run db:migrate`, `npm run seed:local` | Fresh disposable stack. The container runs as root, so PostgreSQL ran as a system user through `SUPABASE_NATIVE_POSTGRES_USER`. |
| `npm run test:integration`                                                                         | 50 passed.                                                                                                                      |
| `SIGNAL_REQUIRE_LOCAL_FIXTURES=1 npx playwright test -c .local/pw.config.ts --trace off`           | 14 passed. The ignored local config only points Playwright at the container's pre-installed Chromium.                           |

### AI contributions and corrections

Claude Code wrote the audit, tokens, primitives, page changes and these records. It preserved every string, role and accessible name that the end-to-end suite relies on. Three corrections: the first draft put a live character count inside the textarea label, which changed the field's accessible name as the operator typed, so the count moved outside the label and is `aria-hidden`. The first screenshots showed grey buttons, which turned out to be a colour transition captured mid-way after switching schemes, not a style bug. One Chromium run failed because the screenshot script had already assessed a fixture as the seeded operator. After a database reset all 14 passed.

### Not done

No hosted deployment, no new recording and no change to the frozen video or write-up. The local model runtime was not started, so its states were covered by the existing Chromium stubs only.

### Git checkpoint

Branch `claude/project-thread-cc0l3g`, not pushed at the time of writing. Pushing and any pull request wait for the owner.

## Operator self-registration, December 8, 2026

On the same branch, at the owner's request ([D-35](../DECISIONS.md#operator-self-registration-decision)). New files: `src/domain/registration.ts`, `src/app/sign-up/` (page, form, action), `src/app/_components/auth-layout.tsx`, `tests/unit/registration.test.ts` and `tests/e2e/registration.spec.ts`. Changed: `supabase/config.jsonc`, `src/server/auth/session.ts` (the actor now carries name and email), `src/proxy.ts` (`/sign-up` in the matcher), the sign-in page and the workspace sidebar.

| Command                                                            | Result                                                                                                                                                                         |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A direct Auth probe with the publishable key after a stack restart | Short password refused with `weak_password`, valid sign-up returned a session and the name metadata, duplicate refused with `user_already_exists`. The probe user was deleted. |
| `db reset --no-seed`, `npm run db:migrate`, `npm run seed:local`   | Fresh stack, 12 migrations, both seeded operators verified.                                                                                                                    |
| typecheck, lint, format check, build                               | All passed.                                                                                                                                                                    |
| `npm test`                                                         | 593 passed, including 18 new registration tests.                                                                                                                               |
| `npm run test:integration`                                         | 50 passed.                                                                                                                                                                     |
| Chromium, all specs                                                | 19 passed: the existing 14, one registration flow and four axe runs of `/sign-up`.                                                                                             |
| `supabase db advisors --fail-on warn`                              | No issues.                                                                                                                                                                     |

Corrections: the first browser run found that React resets an uncontrolled form after an action, which wiped the name and email after a refused registration. The fields are now controlled, and the test checks that the name is kept. The first assertions also matched Next's route announcer, which has `role="alert"`, so the test scopes alerts to `main`.

## Hosted Supabase connection, December 8, 2026

On the same branch, at the owner's request ([D-36](../DECISIONS.md#hosted-supabase-decision)). Changed: `src/server/auth/config.ts`, `scripts/migrate-local.mjs` (the file listing moved to the new `scripts/migration-files.mjs`) and `package.json`. New: `scripts/migrate-hosted.mjs`, `scripts/hosted.env.example`, `scripts/hosted-db.env.example` and `tests/unit/supabase-config.test.ts`.

| Check                                                                                     | Result                                                                                                                                                                                                |
| ----------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `curl` to the project's JWKS and Auth settings endpoints from the cloud container         | Refused by the egress proxy with 403. The project was never reached, and nothing was applied to it.                                                                                                   |
| A temporary copy of `migrate-hosted.mjs` limited to loopback, run against the local stack | `--list` matched all 12 versions recorded by the CLI. After `db reset --no-seed` it listed 12 pending, refused without `--yes`, applied all 12, then reported nothing to apply. The copy was deleted. |
| Seed, typecheck, lint, format check, build                                                | All passed on the schema built by the hosted script.                                                                                                                                                  |
| `npm test`, `npm run test:integration`, Chromium, advisors                                | 606 unit (13 new), 50 integration and 19 Chromium passed. Advisors reported no issues.                                                                                                                |

The owner posted the project's secret key and database password in the project chat. They were kept only in an ignored file in the disposable container, which was deleted after the check, and they are not in Git. The records advise rotating both.

## Redesign merge into main, December 8, 2026

At the owner's request ([D-37](../DECISIONS.md#redesign-merge-decision)). The branch already contained `main` at `a5081e7`, so the merge adds the redesign (`bedc4ef`), registration (`2578ea3`), the hosted target (`4d79736`), the owner's AGENTS.md commit (`b584c59`), its merge (`75b26f0`), the owner's removal of the P2-01 and P2-03 briefs (`18d1226`) and this records commit.

Records changed: `DECISIONS.md` (D-37), `HANDOFF.md`, `TASKS.md`, `docs/DELIVERY.md`, `docs/UX-DESIGN.md`, `docs/SECURITY.md`, `docs/DEPLOYMENT.md` (heading no longer says branch), `docs/SKILLS.md` and this log. Six links to the removed briefs pointed at deleted files. They now point to the last versions at `75b26f0`.

| Check                       | Result                                                                                                                                                              |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Earlier branch verification | 606 unit, 50 integration and 19 Chromium tests passed in the cloud container on the hosted-target code. `b584c59` and `18d1226` change Markdown only.               |
| Owner's Mac, December 8     | All 12 migrations applied to the hosted project, `--list` reports nothing pending, build passed, `/sign-up` and `/sign-in` return 200 under `npm run start:hosted`. |
| This records commit         | `npm run format:check` on the changed files.                                                                                                                        |
| CI                          | Runs on the pull request. The branch had no CI run before, because CI runs on pull requests and pushes to `main`.                                                   |

The frozen video and write-up still show `a5081e7`. No recording, write-up or submission was changed.

## Bluesky live source, December 9, 2026

At the owner's request ("go with Bluesky", [D-38](../DECISIONS.md#bluesky-live-source-decision)), on branch `claude/project-thread-h6bmwr` from `main` at `bcf5199`. Work done by Claude Code on the owner's Mac.

Changed: `src/domain/discovery.ts` (Bluesky source, `ProviderKey` union, `Conversation.source.externalId`), `src/domain/provider.ts` (per-provider identity check, `blueskyPostUrl`), `src/features/discovery/collect-results.ts`, `src/features/assessment/assess-conversation.ts` (refuses non-synthetic sources), `src/features/operations.ts`, `src/server/persistence/discovery.ts`, the Discovery, run, History, Settings and workspace views, `playwright.config.ts` (e2e servers pin the switch off) and three integration tests (`fixtureId` to `externalId` on discovery results). New: `src/server/providers/bluesky.ts`, `supabase/migrations/20261209_001_bluesky_live_source.sql`, `tests/unit/bluesky-provider.test.ts`.

| Check                                                                      | Result                                                                                                                                                                                                                                                                                           |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Unauthenticated `searchPosts` probe                                        | `api.bsky.app` returned 200, `public.api.bsky.app` 403.                                                                                                                                                                                                                                          |
| `npm run typecheck`, `npm run lint`, `npm run format:check`                | Passed.                                                                                                                                                                                                                                                                                          |
| `npm test`                                                                 | 14 files, 620 tests passed (14 new, all with fictional posts).                                                                                                                                                                                                                                   |
| Migration in a rolled-back transaction on the hosted project               | Applied cleanly. Both function rewrites found their target text.                                                                                                                                                                                                                                 |
| `npm run db:migrate:hosted -- --yes`, then `--list`                        | `20261209_001_bluesky_live_source.sql` applied, nothing pending.                                                                                                                                                                                                                                 |
| Bounded live search through `collectResults` (counts only, no bodies kept) | `term #lifeinsurance`: 20 posts, 0 invalid, all tagged `lifeinsurance`. `life insurance`: 19 posts, 0 invalid. All links matched their URIs. The first version followed the cursor and the AppView refused page two with 403 (`PROVIDER_AUTH`), so the adapter now makes one request per search. |
| Rolled-back hosted transaction with live records                           | `reserve_discovery` reserved a Bluesky run, `finalize_discovery` stored 20 records with a 24-hour expiry and `succeeded`. After forcing expiry, `purge_expired_live_sources` deleted all 20 and their memberships. Rolled back.                                                                  |
| `NEXT_TELEMETRY_DISABLED=1 npm run build`                                  | Passed. `start:hosted` restarted with the switch on.                                                                                                                                                                                                                                             |

Not run: `npm run test:integration` and `npm run test:e2e`, because `.env.local` on this Mac currently points at the hosted project and both need the local stack. The owner's signed-in browser search on the hosted project is pending. The live post bodies used in the rolled-back check were written only to a scratch file, deleted after the check, and are not in Git or this log.

## Live post drafting, December 9, 2026

At the owner's request ("do B", [D-39](../DECISIONS.md#live-post-drafting-decision)), on branch `claude/project-thread-h6bmwr-b` from `main` at `c5979d7`. Work done by Claude Code on the owner's Mac.

Changed: `src/domain/provider.ts` (exported `hasValidIdentity`), `src/domain/assessment.ts` (the screen accepts a valid Bluesky identity, `evaluateConversation` records the engine it is given), `src/features/assessment/assess-conversation.ts` (live posts use `liveAdapter`, refused without it), `src/app/discovery/actions.ts`, the run page, draft form, review page, review labels, Settings and `src/domain/discovery.ts`. New: `src/server/ai/rules-assessment.ts`, `src/app/review/copy-reply.tsx`, `supabase/migrations/20261209_002_live_source_drafts.sql`. Tests: `tests/unit/bluesky-provider.test.ts` (5 new), `tests/unit/review.test.ts` (operator-edit label) and `tests/unit/draft-engine.test.ts` (the AI-boundary file list includes the rules adapter, which makes no network call).

| Check                                                                           | Result                                                                                                                                                                                                                                                                            |
| ------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run typecheck`, `npm run lint`, `npm run format:check`                     | Passed.                                                                                                                                                                                                                                                                           |
| `npm test`                                                                      | 14 files, 625 tests passed.                                                                                                                                                                                                                                                       |
| Purge migration in a rolled-back transaction, then `db:migrate:hosted -- --yes` | Applied cleanly.                                                                                                                                                                                                                                                                  |
| `npm run pilot:runtime -- start`                                                | Checksums verified, runtime ready on 127.0.0.1:9931.                                                                                                                                                                                                                              |
| Live pipeline check (outcomes only, no text kept)                               | `life insurance`: 20 posts, 1 eligible, 12 irrelevant, 6 ambiguous, 1 unsupported language. The local model produced a draft that passed `validateDraft`. `term life insurance`: 17 posts, 0 eligible, 1 excluded for vulnerable context. `#lifeinsurance`: 20 posts, 0 eligible. |
| Build and `start:hosted` with model mode                                        | Passed. `/sign-in` returns 200.                                                                                                                                                                                                                                                   |

Not run: integration and Chromium suites, which need the local stack. CI runs them on the pull request. The rule policy is strict: about 1 in 57 live posts was eligible, because most posts mention life insurance without asking an opening question.

## Bluesky paging, December 9, 2026

At the owner's request ([D-40](../DECISIONS.md#bluesky-paging-decision)), on `claude/project-thread-h6bmwr-b` after `0fd09ba`. Changed: `src/domain/provider.ts` (optional per-provider `limits`), `src/features/discovery/collect-results.ts`, `src/features/discovery/read-options.ts` (result cursor position up to 100), `src/server/providers/bluesky.ts` and `tests/unit/bluesky-provider.test.ts`. New: `supabase/migrations/20261209_003_bluesky_paging.sql` and `20261209_004_bluesky_run_counts.sql`.

| Check                                                                                 | Result                                                                                                                                                                                                                                                        |
| ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unauthenticated probes                                                                | `limit=100` returned 99 posts. `until=` paging returned 97 older posts. A hashtag-only `q` with `until` or `since` returned 400; the same hashtag sent as a plain word with `tag=` returned 200.                                                              |
| `npm run typecheck`, `lint`, `format:check`                                           | Passed.                                                                                                                                                                                                                                                       |
| `npm test`                                                                            | 14 files, 630 tests passed.                                                                                                                                                                                                                                   |
| Migrations 003 and 004 in rolled-back transactions, then `db:migrate:hosted -- --yes` | Applied. The first live store attempt failed on `discovery_runs_result_count_check` (limit 20), which 004 fixes.                                                                                                                                              |
| Live collection (counts only)                                                         | `life insurance`, `#lifeinsurance` and `term #lifeinsurance` each stored 100 posts with 1 duplicate and 0 invalid, in 0.7–1.6 s. Rules marked 1 of the 300 eligible. Before the hashtag fix, `#lifeinsurance` ended partial with `PROVIDER_FAILED` on page 2. |
| Rolled-back hosted store of 100 live posts                                            | `finalize_discovery` returned true and the run `succeeded` with 100 results.                                                                                                                                                                                  |
| `npm run build`                                                                       | Passed. The app and model servers were left stopped, as the owner asked.                                                                                                                                                                                      |

Follow-up the same day: the owner could not see the paging, which was a single "Next results" link. The results page now has numbered pages with Previous and Next (`src/app/_components/ui/pagination.tsx`) and a "Showing X–Y of N" line, through a `page` option in `src/features/discovery/read-options.ts`; the cursor path is kept for existing callers. New `tests/unit/result-pages.test.ts`: 15 files, 633 tests passed, typecheck, lint, format and build passed.

## R-12 records for Bluesky, December 9, 2026

At the owner's request, on branch `claude/project-thread-h6bmwr-r12` from `main` at `f2d1a2d`. Documentation only. The current Bluesky Terms of Service, Community Guidelines and Privacy Policy were read through a fetch agent, and the Developer Guidelines through the built-in browser, because the docs site renders client-side; the rate-limit page could not be read. Added the [Bluesky gate record](PLATFORM-RESEARCH.md#bluesky-gate-record-december-9-2026) with the terms findings, the [live post privacy note](PRIVACY.md#live-bluesky-posts), R-09 and R-12 statuses in `docs/REQUIREMENTS.md` and the L2-01 gaps in `TASKS.md`. The review found a requirement the implementation does not meet yet: Bluesky's Developer Guidelines require a way to delete a post on request, and SIGNAL only deletes after 24 hours. A permission request to Bluesky was drafted for the owner to send; nothing was sent. Check: `npm run format:check`.

Follow-up the same day, at the owner's request: a public `/privacy` page (`src/app/privacy/page.tsx`) explains in plain language what SIGNAL reads, keeps, deletes and never does, links Bluesky's four policy pages, and gives a removal contact. The contact comes from `SIGNAL_CONTACT_EMAIL`; until the owner sets a monitored address the page says none is published yet, so that gap stays open. Linked from the home page, the sign-in and sign-up pages and Settings. Checks: typecheck, lint, format, 633 unit tests and the build passed; `/privacy` returns 200 and renders in the browser.

## Home page and motion redesign, December 9, 2026

Owner request in the project thread; branch `claude/project-thread-cz1lqq` from `main` at `dfe3925`. Claude Code (Opus 5.5) wrote the changes in a cloud container. [Decision D-41](../DECISIONS.md#home-page-and-motion-redesign-proposal)

Changed: `src/app/page.tsx`, new `src/app/_home/` (samples, outcome, playground, motion loader, home motion, browser assessment), `src/app/globals.css` (index list, row, pane and pending classes, Lenis rules, sentence-case labels), `src/app/_components/ui/pending-hint.tsx`, badge, empty state, page header, workspace sidebar, the Discovery run page, Review, History, Settings and the auth layout (label and metadata typography), `tests/e2e/home.spec.ts`, and `package.json`/`package-lock.json` (`gsap` 3.15.1, `lenis` 1.3.30, exact pins).

Verification on the native loopback stack (Supabase CLI 3.5.0, migrations applied, synthetic operators seeded): `npm run typecheck`, `npm run lint`, `npm run format:check` passed; `npm test` 633 passed; `npm run test:integration` 50 passed; `npm run build` passed with `/` still prerendered as static; Chromium (`playwright test`, local config pointing at the preinstalled browser) 25 passed, including 6 new home tests: axe at 375 and 1440 px in both themes, the playground on samples and typed text with no non-loopback request, and Lenis loading only when motion is allowed. A first Chromium run failed one Discovery assertion because a screenshot session had already assessed operator A's fixture; after truncating the local SIGNAL tables, all tests passed.

Bundle: initial JavaScript for `/` (gzip of the chunks referenced by the HTML) went from 178.1 KB on `main` to 182.5 KB. The GSAP, ScrollTrigger and Lenis chunks (about 43.8 KB gzip in total) are not referenced by the HTML and load only on the home page when motion is allowed.

AI mistakes caught during the work: decorative `<span>` elements placed directly inside `<ol>` (invalid list markup, moved to a wrapper), a `setState` call inside an effect flagged by the React hooks lint rule, and the stage list stretching to the grid row height. Pending: the owner's review of the branch and, if it merges, a new demo recording.

## Theme, skeletons and client cache, December 9, 2026

Owner request in the project thread; same branch and PR 5. [Decision D-42](../DECISIONS.md#theme-skeleton-and-cache-decision)

Changed: `next.config.ts` (`staleTimes.dynamic: 30`), `src/styles/tokens.css` (`data-theme` overrides), `src/app/layout.tsx` (pre-paint theme script), new `theme.ts`, `theme-switcher.tsx`, `nav-pending.tsx` and `workspace-skeleton.tsx`, `workspace.tsx` (frame split, skeletons, switcher), the home header and auth layout (switcher), `tests/unit/theme.test.ts` (dark tokens read from the new selectors, plus a parity test) and `tests/e2e/home.spec.ts` (theme persistence).

Results: `npm run typecheck`, `npm run lint` and `npm run format:check` passed; `npm test` 634 passed; Chromium 26 passed. The first Chromium run with route `loading.tsx` files failed 3 tests that expect 404 for another operator's run or draft (got 200, because the response had started streaming). The loading files were replaced with pending-navigation skeletons, and the next run passed. A delayed Review request showed the skeleton in both themes.

## Browser tab icon, December 9, 2026

Owner request after PR 5 merged; branch `claude/project-thread-cz1lqq` restarted from `main` at `8e1eb94`. Added the SIGNAL mark as `src/app/icon.svg` (arcs switch to light in dark mode), `src/app/favicon.ico` (16, 32 and 48 px) and `src/app/apple-icon.png` (180 px, dark tile). `npm run build` lists both icon routes as static; the home page HTML links all three, and each returned 200 from `next start`. Lint and format checks passed.

## Animated sign-in and registration, December 9, 2026

Owner request; delivered as a patch, not committed (the owner commits and pushes). `AuthLayout` now has a typographic brand panel (two-line statement, numbered principles as a hairline index, pulsing rings) and a form column with the theme switcher. New `auth-motion.tsx` loads GSAP after hydration only when motion is allowed. The pre-paint script adds `html.signal-motion` in that case, so the elements start in place, with a CSS fallback that reveals them after 2.5 seconds if GSAP never runs. The form column only moves and never fades. The first full Chromium run failed the registration axe check (color contrast) because axe ran while the fields were fading in. After the change, all 26 Chromium tests passed. Mistakes caught in screenshots: GSAP read the CSS start transform as a pixel offset and left the headline hidden until `y: 0` was set explicitly, and in dark mode the panel had no edge until a border was added.

Follow-up the same day: the owner reported that the left panel appeared far too late. Cause: the panel started hidden and waited for hydration plus the GSAP chunk (or the 2.5-second fallback), which is slow under `next dev`. The entrance is now pure CSS keyframes (`signal-auth-line`, `signal-auth-rise`, `signal-auth-lift`, `signal-auth-ring`) that start with the first paint and stagger through a `--i` custom property, inside `prefers-reduced-motion: no-preference`. `auth-motion.tsx` and the `signal-motion` class were removed, so these pages load no GSAP. Each page now has its own panel: sign-in shows what SIGNAL keeps for a returning operator, registration shows how the workflow runs.

## Search dictation, December 9, 2026

Owner request in the project thread ("implement 3. Recommendation for dictation"), after the research note in `docs/research/VOICE-DICTATION-AND-DRAFT-MODEL.md`. Branch `research/voice-dictation` from `main` at `f93ccce`; not committed (the owner commits and pushes). Claude Code (Opus 5.5) wrote the changes in a cloud container. [Decision D-44](../DECISIONS.md#search-dictation-decision)

Changed: new `src/app/discovery/dictation.ts` (detection, transcript cleanup, merge, errors, downmix), `use-dictation.ts` (on-device recognizer, recording and worker), `moonshine.worker.ts`; `search-form.tsx` (microphone adornment, hint, polite live region); `icons.tsx` (`MicIcon`, `StopIcon`); `globals.css` (`.signal-dictate`); `src/app/privacy/page.tsx`; `package.json` and `package-lock.json` (`@huggingface/transformers` 4.3.2, exact); new `tests/unit/dictation.test.ts`, `tests/e2e/dictation.spec.ts`; `tests/unit/draft-engine.test.ts` (dependency guard now admits the package and confines it to the worker); `docs/PRIVACY.md`, `DECISIONS.md`.

Verification on the native loopback stack (Supabase CLI 3.5.0, 16 migrations, synthetic operators seeded): `npm run typecheck`, `npm run lint`, `npm run format:check` passed; `npm test` 646 passed; `npm run build` passed; Chromium 29 passed, including axe on Discovery with the button. The Transformers.js chunk loads only from the worker, not with the Discovery page. Not verified: real on-device recognition, the Moonshine download and transcription (Hugging Face was unreachable from the container), Safari, and Firefox.

AI mistakes caught during the work: a second `role="status"` region broke the existing tests' single-status locators (changed to `aria-live="polite"`); the first stand-in recognizer declared `processLocally` as an instance field, which the detection correctly rejected; the dependency guard in `draft-engine.test.ts` failed until updated.

## Live eligibility question rules, December 9, 2026

Owner question in the project thread: why live posts such as "life insirance shold be cheaper #life-insurance" and "If you have life insurance, you can probably get a pay out" were View-only, and whether the Granite model needed tuning. Claude Code (Opus 5.5) traced the decision to the rules: `assessRules` and the screen in `src/domain/assessment.ts` require a question that opens the post, names life insurance and ends with "?". The model only drafts. Both posts state an opinion or advice and stay view-only. The owner then chose fixes 1, 2 and 3 (D-45). Branch `claude/project-thread-9dbvmb` from `main` at `f861d89`; not committed (the owner commits and pushes). Delivered as `patches/eligibility-question-rules.patch` in the project files.

Changed: `src/domain/assessment.ts` (`mentionsLifeInsurance` with one-edit matching, `explicitLifeInsuranceQuestion` with the later-question and no-mark rules), `src/server/ai/fixture-assessment.ts` (fixtures still need an opening question), `src/server/ai/rules-assessment.ts` (comment), `tests/unit/assessment.test.ts` (22 new cases), `DECISIONS.md`, `TASKS.md`, `HANDOFF.md` and this log.

Results: `npm run typecheck`, `npm run lint` and `npm run format:check` passed; `npm test` 670 passed; `npm run build` passed; Chromium `tests/e2e/home.spec.ts` 7 passed (the home playground runs the same rules). Not run: database-backed Chromium specs (no local Supabase in this container) and a live Bluesky search, so the yield change is unmeasured.

AI mistakes caught during the work: one test used "insuranse" as a two-typo example although it is one edit; the test was corrected. A probe of the new rules found headline false positives under fix 3 ("How life insurance saved my family"); the owner then asked to tighten fix 3 to yes/no openers, and those cases are now tests that stay view-only.

Follow-up the same day, owner request: clearer eligibility wording. The results filter now says "View-only" (matching the badges) and "Not assessed yet" instead of "Unassessed". Reason labels: `ambiguous` "No direct life-insurance question", `policy_uncertain` "Contains contact details or unclear context", `unsupported_language` "Not in English", `insufficient_context` "Too short or too long to judge". The state names Eligible, View-only and Excluded are unchanged. Changed `assessment-reason-labels.ts`, `discovery/[runId]/page.tsx`, `assessment-panel.tsx`, `tests/e2e/discovery.spec.ts` and `docs/UX-DESIGN.md`. Typecheck, lint, format and build passed; `npm test` 670 passed; Chromium `home.spec.ts` 7 passed. `discovery.spec.ts` needs the local Supabase stack and was not run here.

## Live language and model veto, December 9, 2026

Owner request in the project thread ("do both") after an English news post was labelled "Not in English" and a question about using the model to tell posts apart. Same branch, not committed (the owner commits and pushes). [Decision D-46](../DECISIONS.md#live-language-and-model-veto-decision)

Changed: `src/server/providers/bluesky.ts` (`postLanguage`, `looksEnglish`), `src/domain/assessment.ts` (`model_declined`, engine `rules_model`, `applyModelVerdict`), `src/server/ai/local-model.ts` (`intent-v1`, `requestLocalIntent`), `src/server/ai/draft-engine.ts` (`configuredLiveReview`), `src/features/assessment/assess-conversation.ts` (`liveReview`), `src/app/discovery/actions.ts`, the assessment panel and source note, `assessment-reason-labels.ts`, new `supabase/migrations/20261209_005_live_model_veto.sql`, unit tests in `bluesky-provider.test.ts` and `local-model.test.ts`, `docs/AI-PROCESSING.md`, `DECISIONS.md`, `TASKS.md`, `HANDOFF.md` and this log.

Verification on a fresh native loopback stack (Supabase CLI 3.5.0, 17 migrations, synthetic operators seeded): `npm run typecheck`, `npm run lint` and `npm run format:check` passed; `npm test` 685 passed; `npm run test:integration` 50 passed; `npm run build` passed; Chromium 29 passed. A rolled-back `record_assessment` call stored engine `rules_model` with reason `model_declined` and wrote the audit receipt. Not run: the real Granite runtime (no weights in this container), so the veto's accuracy and latency are unmeasured; a live Bluesky search.

Follow-up the same evening, owner request: "life-insurance", "lifeinsurance", "life insurance", "life.insurance" and "life_insurance" are the same phrase. `mentionsLifeInsurance` now accepts any run of spaces, ".", "-" or "_" between the words (or none), and checks letter and digit boundaries instead of `\b`, so "#life_insurance" matches and "wildlife insurance" or "halflife insurance" do not. Four new cases in `tests/unit/assessment.test.ts`. `npm run typecheck`, `npm run lint`, `npm run format:check` passed; `npm test` 689 passed; `npm run build` passed; Chromium `home.spec.ts` 7 passed.

## Life-event eligibility, December 9, 2026

Owner question in the project thread: how to turn the app into what the assessment brief asks for. The brief targets people whose life events suggest they might need life insurance; SIGNAL only drafted for explicit questions. Claude Code (Opus 5.5) posted a plan with a recommended rules-only fallback; the owner chose the full option with the model veto (D-47). Built on a local branch from `eligibility-question-rules` at `103a416`; not committed (the owner commits and pushes). Delivered as `patches/life-event-eligibility.patch` in the project files.

Changed: `src/domain/assessment.ts` (`eligibility-v2`, `life_event_signal`, `personalLifeEvent`, widened grief screen, `draftKinds` and the `kind` in the draft context), `src/domain/draft.ts` (`opener-v1`, `promptVersionFor`, `allowsOpenerText`, fixture openers), `src/features/review/generate-draft.ts` (records the prompt for the post's kind), `src/features/assessment/assess-conversation.ts` and `src/server/ai/draft-engine.ts` (veto by kind), `src/server/ai/local-model.ts` (`openerInstructions`, `event-v1`, shared `askLocalModel`), `src/server/ai/rules-assessment.ts`, `src/server/ai/fixture-assessment.ts`, `src/server/providers/synthetic.ts` (four labelled life-event fixtures), the home page, samples and playground, reason labels, search placeholder, approval attestation, `/privacy`, new `supabase/migrations/20261209_006_life_event_eligibility.sql`, tests (`tests/unit/assessment.test.ts`, new `tests/unit/life-event-draft.test.ts`, `local-model.test.ts`, `bluesky-provider.test.ts`, `draft.test.ts`, `tests/integration/draft.test.ts`, `tests/e2e/home.spec.ts`, `tests/e2e/discovery.spec.ts`, `tests/pilot/standalone.pilot.ts`), `docs/AI-PROCESSING.md`, `docs/REQUIREMENTS.md`, `docs/TESTING.md`, `docs/API.md`, `DECISIONS.md`, `TASKS.md`, `HANDOFF.md` and this log.

Verification on a fresh native loopback stack (Supabase CLI 3.5.0, `db reset`, 18 migrations, synthetic operators seeded): `npm run typecheck`, `npm run lint` and `npm run format:check` passed; `npm test` 727 passed; `npm run test:integration` 53 passed; `npm run build` passed; Chromium 30 passed with one worker (with the default workers the registration spec failed once with "Registration error" and passed when rerun alone; it does not touch the changed code). Not run: the real Granite runtime (no weights in this container), so `opener-v1` wording and `event-v1` accuracy are unmeasured; a live Bluesky search, so the yield is unmeasured; `npm run db:migrate:hosted`.

AI mistakes caught during the work: the first migration missed the `response_drafts_read_owned` row policy, which also pins `eligibility-v1`, so a generated draft could not be read back (integration tests failed with `STALE_SOURCE`); the policy now accepts both versions. A first forged-row integration check passed for the wrong reason, because `record_assessment` replays an existing receipt; it now checks the table constraint directly.

Real-runtime checks the same evening, on the owner's Mac with the pinned Granite 4.2 3B runtime and no database. Run 1: `event-v1` answered 8 of 10 synthetic probes as expected in 0.35 to 0.5 s each warm (2.8 s cold). It vetoed "I just started my own insurance agency, DM me for quotes" and a fiction post, passed the sarcastic "We just bought our first home, said no one in this economy lol", and vetoed "I'm officially self-employed and terrified". `opener-v1` produced five openers in 2.9 to 3.6 s; four passed validation and the baby opener ("Congratulations on welcoming your first baby!…") was refused by the shared `personal_context` rule for "your … baby". Run 2, after adding a mixed-feelings sentence to `event-v1` and a ban on "your" before family words to `opener-v1`: the veto let all 10 probes through, including the agency advert and the fiction post, and the model still wrote "your first baby" and "your partner", so three of five openers passed. AI mistake: the mixed-feelings sentence made the 3B veto accept everything; it was removed and `event-v1` is back to its run 1 wording. The deterministic rules now carry those cases instead: the sarcasm screen matches "said no one", a new promotion screen ("DM me", "for quotes", "link in bio" and similar) keeps adverts view-only before any model call, and the fiction post never matches `personalLifeEvent`. `opener-v1` now carries one worked example for a new baby and adds "partner" to the ban. The prompt names stay `opener-v1` and `event-v1` because no draft or veto answer was stored under the earlier wording.

Run 3, after that change: the rules alone keep three of the ten probes view-only before any model call, the agency advert and the "said no one" post (`ambiguous`) and the fiction post (`life_event_only`); the other seven are Eligible with `life_event_signal`. Asked directly, `event-v1` answered `request` for the five sincere events and "We are closing on our new home on Friday!", and `not_request` for the agency advert, the fiction post and "I'm officially self-employed and terrified"; it still answered `request` for the "said no one" post, which the rules stop first. Each answer took 0.27 to 0.39 s warm (0.62 s for the first). In the real flow the model therefore sees seven posts and vetoes one, the nervous self-employment post, which errs towards silence. `opener-v1` produced five openers in 2.1 to 2.6 s and four passed validation: the house, bakery, wedding and expecting openers. The baby opener copied the worked example but kept "your first baby" ("Congratulations on welcoming your first baby! The first weeks are such a whirlwind. How are things going so far?") and was refused by the shared `personal_context` rule, so no unsafe text can reach review.

On December 9 the owner chose a narrow exemption for that case: in a generated life-event opener, "your" before the announced baby, son, daughter or twins no longer counts as `personal_context`; every other rule still applies and operator edits get no exemption (`src/domain/draft.ts`, `tests/unit/life-event-draft.test.ts`, `docs/AI-PROCESSING.md`, `DECISIONS.md`). `npx vitest run` passed 730 tests in 17 files; `npm run lint`, `npm run format:check` and `npm run typecheck` passed. Run 4, with the local runtime already healthy on `127.0.0.1:9931`: `opener-v1` produced the same baby opener and all five openers (baby, house, bakery, wedding, expecting) now pass validation.

## Vercel main-only deployments, December 10, 2026

Owner request in Grok Build: "add vercel and config it so that only main triggers a deploy." Claude Code (Opus 5.5) found that the owner had already created the Vercel project `signal` at 11:29 that morning, connected to `Petrit-Halabaku/signal` with production branch `main`, with all 12 variables from `.env.local` set for Production and Preview and one ready production deployment. Branch `chore/vercel-main-only` from `main` at `b715a9f`. [Decision D-48](../DECISIONS.md#vercel-deployment-decision)

Changed: new `vercel.json`; `docs/DEPLOYMENT.md` (new Vercel section), `DECISIONS.md` (D-48), `HANDOFF.md`, `TASKS.md` and this log. Project setting changed with the CLI: the Ignore Command.

| Check                                                                                    | Result                                                                                                                                                                                                                            |
| ---------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `minimatch` 11.0.10 against the repository's branch names                                | `*` matched `main`, `auth-motion` and `mainline` but not `fix/dated-events`, `claude/project-thread-cc0l3g` or any other name with `/`. `**` matched all of them. So `"*": false` would have left slash-named branches deploying. |
| `vercel.json` against `https://openapi.vercel.sh/vercel.json` with Ajv 6.15.0            | Valid. `npx prettier --check vercel.json` passed.                                                                                                                                                                                 |
| `vercel project update signal --ignore-command '[ "$VERCEL_GIT_COMMIT_REF" != "main" ]'` | The API returned the stored `commandForIgnoringBuildStep`. In `sh` and `bash` the command exits 1 (build) for `main` and 0 (cancel) for `fix/dated-events`, `claude/project-thread-cc0l3g`, `mainline` and an empty ref.          |
| `curl` on the production deployment                                                      | `/`, `/sign-in`, `/sign-up` and `/api/health` returned 200, and readiness returned `{"status":"ok"}`. The deployment URL redirected to Vercel sign-in, and `signal-rouge-one.vercel.app` redirects to the production domain.      |
| `vercel project protection signal`                                                       | Vercel Authentication on all deployments except custom domains; Git fork protection on.                                                                                                                                           |

Pushing `4c4c153` to `chore/vercel-main-only` and opening [PR 14](https://github.com/Petrit-Halabaku/signal/pull/14) created no Vercel deployment: `vercel ls signal` still listed only the earlier production deployment, and the PR's only check was GitHub Actions. Not verified: the merge to `main` that should deploy production. The Node.js version Vercel used is not in the build log.

AI mistakes and side effects: `vercel link --yes --project signal` wrote a `VERCEL_OIDC_TOKEN` into the owner's ignored `.env.local` without asking first, and appended a duplicate `.vercel` line to `.gitignore`, which was reverted because `.vercel/` is already ignored. Variable values were never printed; only names were listed.

## Drafting on Vercel through a tunnel, December 10, 2026

Owner request: "i need the app to be in vercel . give me a solution because i will have to do it today", after Generate showed "runtime is not running" in production. Claude Code (Opus 5.5) advised waiting until after December 12; the owner kept the requirement, recorded as [D-49](../DECISIONS.md#hosted-drafting-decision). Built in a cloud checkout of `main` at `9d375e9` and handed over uncommitted as a patch.

Changed: `src/server/ai/local-model.ts` (`modelEndpoint`, `configuredTransport`, `tunnelTransport`, `localModelDraftFor`; the loopback transport now shares a pinned transport that can send a bearer key; transports carry their origin), `src/server/ai/draft-engine.ts` (reads `SIGNAL_MODEL_URL` and `SIGNAL_MODEL_KEY`, fails closed on bad values), `scripts/local-model-runtime.sh` (`--api-key-file` when `.local/pilot/api-key` exists), `scripts/hosted.env.example`, `tests/unit/local-model.test.ts` (19 cases), `tests/unit/draft-engine.test.ts` (the adapter may import `node:https`), `docs/DEPLOYMENT.md`, `DECISIONS.md` and this log.

| Check                                                                                                       | Result                                                                                                                                                          |
| ----------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npx tsc --noEmit -p .`, `npm run lint`, `npx prettier --check .`                                           | Passed.                                                                                                                                                         |
| `npx vitest run`                                                                                            | 761 passed in 17 files (742 before, 19 new).                                                                                                                    |
| `npm run build`                                                                                             | Passed.                                                                                                                                                         |
| A temporary test against an HTTPS stub with a self-signed certificate (`NODE_EXTRA_CA_CERTS`), then deleted | `localRuntimeStatus`, `generationMode` and an `event-v1` request reached `/health` and `/v1/chat/completions` with `Bearer <key>`, certificate verification on. |

Not verified: a real Cloudflare tunnel, llama.cpp `b12977` with `--api-key-file` (that `/health` stays public and inference returns 401 without the key), latency from Vercel to the Mac against the six-second attempt, and a production draft on Vercel.

## SIGNAL project identity, December 17, 2026

Codex updated the homepage footer, design token comment, project instructions, decision records, handoff, requirements, delivery notes, deployment guide and this log. The tunnel helper now targets the SIGNAL project address. The synthetic demonstration label and review requirements remain in place.

On `main`, `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run build`, `bash -n scripts/model-tunnel.sh` and `git diff --check` passed. The first unit run included a Node proxy warning in a subprocess's stderr. With only that warning disabled (`NODE_OPTIONS=--disable-warning=UNDICI-EHPA npm test`), all 761 tests passed. The generated homepage contained the updated footer. The tunnel redeploy command was not executed.
