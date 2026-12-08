# SIGNAL agent instructions

This file is the canonical project instruction source for Codex and Claude Code. SIGNAL is the Social Listening Outreach Agent project for the Amanet technical assessment. The internal deadline is December 9, 2026, with December 10–11 reserved as grace. The repository owner sets scope and approves decisions that affect product behavior or external access.

## Start a session

1. Open the authorized SIGNAL checkout and run `git status --short --branch` and `git log -5 --oneline`. Preserve existing changes and history. If another session is editing the same files, coordinate the affected work first.
2. Read [HANDOFF.md](HANDOFF.md), [TASKS.md](TASKS.md), [DECISIONS.md](DECISIONS.md), and the relevant ticket in the [backlog](docs/BACKLOG.md). Use the [documentation index](docs/README.md) to locate the supporting specifications.
3. Reconcile the requested work using the synchronization protocol below. Locate applicable [skills](docs/SKILLS.md) and confirm available access in the active environment.

## Roadmap and Backlog Synchronization Protocol

The SIGNAL repository is the single source of truth for project execution, subject to the original Amanet assignment requirements and approved stakeholder clarifications in the [source register](docs/REQUIREMENTS.md#source-register).

- Maintain exactly one authoritative [implementation backlog](docs/BACKLOG.md) for ticket identifiers, order, dependencies, scope, and acceptance criteria. Keep implementation planning in that backlog and preserve the ticket definitions unless the owner approves a change. Ticket renumbering requires explicit authorization. Use external development plans only to schedule work and allocate resources.
- Before executing a prompt, reconcile it with the current checkout, source register, backlog, task status, handoff, and decisions. Verify the exact ticket, its dependencies and acceptance criteria, and the owner's authorization. Report discrepancies, keep approved architecture and product behavior, and ask the owner to resolve scope changes and stakeholder decisions. Continue independent, authorized work.
- Distinguish confirmed facts backed by authoritative sources, proposals awaiting approval, inferences drawn from evidence, reported claims, and verified outcomes backed by completed checks. Record assumptions and missing evidence with the affected ticket. Use recorded tickets and requirements. Mark a ticket complete only when its acceptance criteria are satisfied and the evidence is recorded, including which documented conditions applied.
- Resume from the same repository records in every Codex and Claude Code session, including across accounts, interfaces, models, and chat histories. Use the authorized checkout and respect each environment's access policies.

After every completed ticket, reconcile the following records with the verified state. Update each record where its information changed and link to existing details and evidence.

- [Backlog](docs/BACKLOG.md) and [TASKS.md](TASKS.md) for the approved ticket definition and verified status. Record known blockers with the affected ticket and link to the relevant gate.
- [HANDOFF.md](HANDOFF.md) for current work and the exact next ticket, its satisfied or outstanding dependencies, and the first implementation action when authorized.
- [DECISIONS.md](DECISIONS.md) for significant decisions. Update [test guidance](docs/TESTING.md) when verification procedures change.
- [AI development log](docs/AI-DEVELOPMENT-LOG.md) for changed files, exact commands and observed test results, checks still pending, AI contributions and mistakes, and Git checkpoint details. Record the branch, commit, working tree status, and any verified remote checkpoint.

## Engineering boundaries

- Keep work reversible and easy to explain in a live walkthrough. Preserve behavior and existing Git history. Prefer a small, typed implementation with clear boundaries over extra layers.
- Keep Phase 0 to tooling, documentation, shared design tokens, and the smoke page. Review the official brief before treating a product requirement as confirmed. Review the supplied prototype and product specification before finalizing product layouts.
- Apply the Phase 1 [requirements](docs/REQUIREMENTS.md) and [provider activation gates](docs/PLATFORM-RESEARCH.md#activation-gate) to Phase 2 work.
- Name SQL migrations `YYYYMMDD_NNN_description.sql` under `supabase/migrations/`. Start at `001` on each date and increment in application order. Apply them locally with `npm run db:migrate`. [Migration workflow](docs/DEPLOYMENT.md#local-supabase-for-discovery)
- Prohibit automatic outreach, unauthorized collection, scraping that violates platform terms, commercial API use without verified permission, and outreach that exploits sensitive personal circumstances.
- Use visibly labeled synthetic records in demonstrations. Keep credentials, real personal data, and restricted materials out of Git, test artifacts, logs, and shared agent context. Keep private local inputs under the ignored `.local/` directory.
- Obtain authorization before paid provisioning or transferring assessment materials between accounts or services.

## Prompt Engineering Protocol

For a complex development task, a generated prompt must name the target coding agent and concrete objective, provide relevant repository context, and identify the files or modules in scope, dependencies, and explicit constraints and permissions. Include testable acceptance criteria, verification commands, a stopping condition, and handoff requirements.

Use `prompt-master` only when explicitly asked to write, improve, or adapt a prompt for a specific AI tool. Before optimizing a complex execution prompt, apply the synchronization protocol and reference the canonical ticket, specifications, and decisions. Keep approved scope, security controls, visual design, and authorization intact. Keep credentials and restricted inputs out of prompts. Skip recursive invocations and handle routine implementation directly. [Skill guidance](docs/SKILLS.md#prompt-engineering-workflow)

## Verify and finish

1. For a foundation or release checkpoint, run `npm ci`, `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test`, `npm run build`, and `npm run test:e2e` with Chromium installed. For narrower changes, run the checks that exercise the changed behavior and state the scope.
2. Review the diff and Git status. Inspect the set of files to be committed for credentials, private references, generated output, and unrelated changes. Keep coherent commits and preserve history. Follow the owner's instructions for remote actions. Keep AI tooling attribution out of commit message trailers.
3. Record the checkpoint using the synchronization protocol above.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
