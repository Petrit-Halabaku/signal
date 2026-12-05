# P2-01 · Sign in and persist a synthetic run

Completed-ticket reference. See [TASKS.md](../../../TASKS.md#phase-2) for verified status and [HANDOFF.md](../../../HANDOFF.md#next-implementation-action) for the next ticket.

```text
## Preflight

Codex, apply the synchronization protocol in AGENTS.md. Reconcile this P2-01 brief with the current checkout, TASKS.md, HANDOFF.md and the ticket in docs/BACKLOG.md. If P2-01 is complete, report the recorded checkpoint and stop. Report discrepancies and verify the ticket's dependencies and explicit owner authorization before proceeding with P2-01.

## Goal

Deliver the P2-01 local workflow where a seeded operator signs in, submits a bounded synthetic search and can reopen the persisted run.

## Constraints

Use a confirmed disposable local Supabase stack, a loopback app and visibly labeled fictional records. Preserve the foundation route and use existing tokens for the provisional pages. Keep credentials in ignored local configuration and out of prompts, code, command output, logs and test artifacts. Never link or reset a remote or shared database, provision paid infrastructure, call live providers or models, or enable outreach. Later tickets and external account setup are out of scope.

## Context and scope

Phase 0 is the runnable Next.js App Router foundation. Phase 1 supplies the specification and backlog. Use R-08 and M-01 in docs/REQUIREMENTS.md, decisions D-10/D-12/D-13 and local runtime follow-up D-18 in DECISIONS.md, and the discovery and ownership guidance in docs/DATABASE.md, docs/API.md, docs/ARCHITECTURE.md and docs/UX-DESIGN.md.

Work in supabase/ for local config and the run migration, scripts/ for the local seed, src/server/auth/ and src/server/persistence/ for session and data access, and src/app/sign-in/ and src/app/discovery/ for the routes and action. Keep supporting session wiring, validation and fixture code narrow. Add checks under tests/integration/ and tests/e2e/. Limit new dependencies to those required for the local path and explain any lockfile changes. Seek owner approval before changing architecture, product scope or external access.

## Acceptance

- A clean local reset applies the migration and seeds two fictional operators. Signed-out visitors cannot access private runs.
- A signed-in operator can submit a valid keyword or hashtag against a small deterministic fixture. The page shows ready, running and terminal states and labels synthetic data. Reload the run and reopen it after an app restart and fresh sign-in.
- The same operation key and input return the original run with one stored row. Reusing the key with different input gives a conflict. An invalid query creates no row.
- Verify owner-only reads and writes using both operators. RLS denies cross-owner reads, direct client mutations are denied, and forged ownership is rejected at the application boundary. Derive ownership from the verified session.

## Verification and handoff

Follow the current local Supabase setup in docs/DEPLOYMENT.md. Use the pinned native CLI, a dedicated disposable loopback stack for reset verification, `npm run db:migrate` and `npm run seed:local`. Use `YYYYMMDD_NNN_description.sql` for migration filenames.

Follow docs/TESTING.md. Run `npm ci`, `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test` and `npm run test:integration`. Run `npm run build`, then `npm run test:e2e -- --project=chromium` for sign-in and reload. Verify reopening the same run in Chromium after restarting the app. Install Chromium with `npm exec -- playwright install chromium` if needed. Review `git diff --check`, the diff and Git status.

Record verified outcomes, blockers and Git status using the synchronization protocol. Report the next ticket from HANDOFF.md and stop after the P2-01 checkpoint or at a blocker that requires owner action.
```

**Target agent** · Codex. The brief carries forward the local-only boundary, observable checks and stop condition for one backlog ticket.

This prompt is for an agentic tool with real system access. Review the scope locks, forbidden actions, and stop conditions before pasting. Confirm file paths, directories, and permissions match the actual project.
