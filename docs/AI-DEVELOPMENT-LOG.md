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
- Read the installed Codex guidance and its OpenAI task brief. The saved P2-01 prompt asks the implementation session to add an explicit command for the local integration tests because the current Vitest configuration selects unit tests. The next action after owner authorization is to verify Docker and a working Supabase CLI for the disposable local stack. [P2-01 Codex prompt](prompts/phase-2/p2-01-codex.md) · [Handoff](../HANDOFF.md#resume-with-p2-01)
- `npm run format:check` and `git diff --check` passed. A local check resolved 70 Markdown links, the shared instruction import and the specifications cited in the prompt. The comparison with `HEAD` found no changes to the product specifications, foundation code or test configuration. The local database runtime and P2-01 acceptance checks belong to implementation.
