# SIGNAL Phase 0 handoff

## State

The SIGNAL directory started empty. Git history, app files, installed project dependencies, and project-local agent instructions were absent. Phase 0 is locally verified and has an initial checkpoint on `main`, titled `Initialize SIGNAL Phase 0 foundation`. The checkpoint contains a Next.js App Router scaffold, shared theme tokens, verification tooling, and this repository-based handoff.

The original Amanet assignment and design prototype were missing from the checked local paths. [Source register](docs/REQUIREMENTS.md)

## Resume in Codex or Claude

1. Open the authorized SIGNAL checkout and read [AGENTS.md](AGENTS.md). Claude Code loads the same instructions through [CLAUDE.md](CLAUDE.md). If the active profile restricts project instruction imports, open `AGENTS.md` explicitly. [Claude Code project instructions](https://code.claude.com/docs/en/memory#share-one-file-with-other-coding-tools)
2. Check the branch, head, and working tree. Read [TASKS.md](TASKS.md), [DECISIONS.md](DECISIONS.md), and the latest [AI development log](docs/AI-DEVELOPMENT-LOG.md).
3. Use the [README](README.md) for setup and [testing](docs/TESTING.md) for the command matrix. The Phase 0 app requires no service credentials.
4. Use authorized references for private assessment files and keep approved local copies in `.local/inputs/`. The repository is the shared engineering context for authorized Personal and Work sessions.

## Phase 0 deliverables

| Area                     | Files                                                                                                                |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| Instructions and handoff | `AGENTS.md`, `CLAUDE.md`, `HANDOFF.md`, `TASKS.md`, `DECISIONS.md`, `GLOSSARY.md`                                    |
| Project documentation    | `README.md`, `docs/README.md`, `docs/SKILLS.md`, `docs/AI-DEVELOPMENT-LOG.md`, and topic documents in `docs/`        |
| App and styling          | `src/app/`, `src/styles/tokens.css`, `next.config.ts`, `postcss.config.mjs`                                          |
| Developer tooling        | `package.json`, `package-lock.json`, `.nvmrc`, `tsconfig.json`, `eslint.config.mjs`, and Prettier config and ignores |
| Tests and safeguards     | `tests/`, `vitest.config.ts`, `playwright.config.ts`, `.github/workflows/ci.yml`, `.env.example`, `.gitignore`       |

## Verification

Clean dependency installation, TypeScript, ESLint, Prettier, 20 Vitest contrast checks, the Webpack production build, and two Chromium smoke tests passed. The Chromium run covered the built route at desktop width in light mode and mobile width in dark mode. Hosted CI awaits an authorized repository. [AI development log](docs/AI-DEVELOPMENT-LOG.md)

## Next authorized work

Obtain the official brief and supporting materials, then obtain the supplied prototype and product specification. Reconcile the requirements and prototype with the owner. Scope, platform permissions, the human review workflow, persistence and identity, AI use, and delivery access are open. Use the source register and proposed decisions to record those outcomes before selecting a product slice.

The internal completion deadline is December 9, 2026. The grace period is December 10–11. [Delivery](docs/DELIVERY.md)
