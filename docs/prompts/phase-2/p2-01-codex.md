# P2-01 · Sign in and persist a synthetic run

```text
## Goal

You are Codex in the SIGNAL repository. Implement only P2-01 after the owner explicitly authorizes Phase 2. Deliver one private local workflow where a seeded operator signs in, submits a bounded synthetic search and can reopen the persisted run. Stop if authorization is missing.

## Constraints

Use a confirmed disposable local Supabase stack, a loopback app and visibly labeled fictional records. Preserve the foundation route and use existing tokens for the provisional pages. Keep credentials in ignored local configuration and out of prompts, code, command output, logs and test artifacts. Never link or reset a remote or shared database, provision paid infrastructure, call live providers or models, or enable outreach. Later tickets and external account setup are out of scope.

## Context and scope

Phase 0 is the runnable Next.js App Router foundation. Phase 1 supplies the specification and backlog. Read AGENTS.md, HANDOFF.md, TASKS.md and P2-01 in docs/BACKLOG.md. Use R-08 and M-01 in docs/REQUIREMENTS.md, decisions D-10/D-12/D-13 in DECISIONS.md, and the discovery and ownership guidance in docs/DATABASE.md, docs/API.md, docs/ARCHITECTURE.md and docs/UX-DESIGN.md.

Use Node.js 22, npm, Docker and a working Supabase CLI. Work in supabase/ for local config, the run migration and seed, src/server/auth/ and src/server/persistence/ for session and data access, and src/app/sign-in/ and src/app/discovery/ for the routes and action. Keep supporting session wiring, validation and fixture code narrow. Add checks under tests/integration/ and tests/e2e/. Limit new dependencies to those required for the local path and explain any lockfile changes. Seek owner approval before changing architecture, product scope or external access.

## Acceptance

- A clean local reset applies the migration and seeds two fictional operators. Signed-out visitors cannot access private runs.
- A signed-in operator can submit a valid keyword or hashtag against a small deterministic fixture. The page shows ready, running and terminal states and labels synthetic data. Reload the run and reopen it after an app restart and fresh sign-in.
- The same operation key and input return the original run with one stored row. Reusing the key with different input gives a conflict. An invalid query creates no row.
- Verify owner-only reads and writes using both operators. RLS denies cross-owner reads, direct client mutations are denied, and forged ownership is rejected at the application boundary. Derive ownership from the verified session.

## Verification and handoff

Begin with `docker version`, `supabase --version` and `supabase db reset --help`. If the installed CLI fails, follow the isolated version check in docs/DEPLOYMENT.md. The recorded v3.5.0 check covered version and help. After confirming a disposable local target, run `supabase init` if needed, `supabase start` and `supabase db reset --local`.

Follow docs/TESTING.md. Run `npm ci`, `npm run typecheck`, `npm run lint`, `npm run format:check` and `npm test`. The current Vitest config selects unit tests, so add and run an explicit invocation for the local RLS and action tests. Run `npm run build`, then `npm run test:e2e -- --project=chromium` for sign-in and reload. Verify reopening the same run in Chromium after restarting the app. Install Chromium with `npm exec -- playwright install chromium` if needed. Review `git diff --check`, the diff and Git status.

Stop after verifying P2-01 or identifying a blocker you cannot resolve within this scope. Update TASKS.md, HANDOFF.md and docs/AI-DEVELOPMENT-LOG.md with changed files, exact setup and verification commands, observed outcomes, unrun checks and the next authorized action. Leave P2-02 for a separate instruction.
```

**Target agent** · Codex. The brief carries forward the local-only boundary, observable checks and stop condition for one backlog ticket.

This prompt is for an agentic tool with real system access. Review the scope locks, forbidden actions, and stop conditions before pasting. Confirm file paths, directories, and permissions match the actual project.
