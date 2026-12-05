# SIGNAL agent instructions

This file is the canonical project instruction source for Codex and Claude Code. SIGNAL is the Social Listening Outreach Agent project for the Amanet technical assessment. The internal deadline is December 9, 2026, with December 10–11 reserved as grace. The repository owner sets scope and approves decisions that affect product behavior or external access.

## Start a session

1. Open the authorized SIGNAL checkout and run `git status --short --branch` and `git log -5 --oneline`. Preserve existing changes and history. If another session is editing the same files, coordinate the affected work first.
2. Read [HANDOFF.md](HANDOFF.md), [TASKS.md](TASKS.md), and [DECISIONS.md](DECISIONS.md). Open the relevant sections of [requirements](docs/REQUIREMENTS.md) and the [documentation index](docs/README.md).
3. Verify the current task and its acceptance criteria against the source register. Use [skills](docs/SKILLS.md) to locate relevant guidance in the active environment and load only what applies. Confirm available access in that environment.
4. Record missing evidence and assumptions with the affected task. Proceed with independent, authorized work. Scope changes and stakeholder decisions go to the owner.

## Engineering boundaries

- Keep work reversible and easy to explain in a live walkthrough. Preserve behavior and existing Git history. Prefer a small, typed implementation with clear boundaries over extra layers.
- Keep Phase 0 to tooling, documentation, shared design tokens, and the smoke page. Review the official brief before treating a product requirement as confirmed. Review the supplied prototype and product specification before finalizing product layouts.
- Use the Phase 1 [requirements](docs/REQUIREMENTS.md), [provider gates](docs/PLATFORM-RESEARCH.md) and [backlog](docs/BACKLOG.md) to scope Phase 2. Start with the next owner-authorized ticket in the handoff.
- Name SQL migrations `YYYYMMDD_NNN_description.sql` under `supabase/migrations/`. Start at `001` on each date and increment in application order. Apply them locally with `npm run db:migrate`. [Migration workflow](docs/DEPLOYMENT.md#local-supabase-for-discovery)
- Prohibit automatic outreach, unauthorized collection, scraping that violates platform terms, commercial API use without verified permission, and outreach that exploits sensitive personal circumstances.
- Use visibly labeled synthetic records in demonstrations. Keep credentials, real personal data, and restricted materials out of Git, test artifacts, logs, and shared agent context. Keep private local inputs under the ignored `.local/` directory.
- Obtain authorization before paid provisioning or transferring assessment materials between accounts or services. Use the same project files for authorized Claude Personal and Claude Work sessions. Respect the separate access policies of each environment.

## Prompt Engineering Protocol

For a complex development task, a generated prompt must name the target coding agent and concrete objective, provide relevant repository context, and identify the files or modules in scope, dependencies, and explicit constraints and permissions. Include testable acceptance criteria, verification commands, a stopping condition, and handoff requirements.

Reference the canonical specifications and decisions. Preserve approved product requirements, architecture, security controls, and visual design. Keep credentials and restricted inputs out of prompts. Execution remains subject to the owner's authorization.

Use `prompt-master` only when explicitly asked to write, improve, or adapt a prompt for a specific AI tool. Skip recursive invocations and handle routine implementation directly. [Skill guidance](docs/SKILLS.md#prompt-engineering-workflow)

## Verify and finish

1. For a foundation or release checkpoint, run `npm ci`, `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test`, `npm run build`, and `npm run test:e2e` with Chromium installed. For narrower changes, run the checks that exercise the changed behavior and state the scope.
2. Review the diff and Git status. Inspect the set of files to be committed for credentials, private references, generated output, and unrelated changes. Keep coherent commits and preserve history. Follow the owner's instructions for remote actions. Keep AI tooling attribution out of commit message trailers. Record AI contributions and mistakes in the development log.
3. Update [TASKS.md](TASKS.md), [HANDOFF.md](HANDOFF.md), and the [AI development log](docs/AI-DEVELOPMENT-LOG.md). Record significant decisions in [DECISIONS.md](DECISIONS.md). Include actual commands and outcomes, known gaps, affected files, and the next authorized task.
