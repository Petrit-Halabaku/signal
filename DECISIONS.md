# SIGNAL decisions

Use this register for material choices. An approved constraint comes from the project owner. A Phase 0 engineering decision is active in the local scaffold and can be changed through a recorded follow-up. A proposed option needs evidence and a product decision before implementation. [Requirements and evidence status](docs/REQUIREMENTS.md)

## Approved for Phase 0

| ID   | Decision                                                                                                                                                               | Authority     |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| D-01 | Use `AGENTS.md` as the shared instruction source, with a relative import in `CLAUDE.md`. Keep handoff and verification evidence in the repository.                     | Phase 0 brief |
| D-02 | Stop at the engineering foundation. Apply the collection, outreach, privacy, commercial access, and provisioning limits in `AGENTS.md`.                                | Phase 0 brief |
| D-03 | Establish the supplied Amanet-inspired palette and semantic light and dark tokens. Review the official brief and supplied prototype before finalizing product layouts. | Phase 0 brief |
| D-04 | Use December 9, 2026 as the internal deadline and December 10–11 as grace. Preserve history and keep the implementation explainable during a walkthrough.              | Phase 0 brief |

## Phase 0 engineering decisions

| ID   | Decision                                                                                                                                                                | Rationale                                                                                                                                                    |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| D-05 | Use one Next.js App Router application, React server components for the smoke page, strict TypeScript, Node.js 22, and npm with a lockfile.                             | A single app provides a familiar development and build flow. App Router supplies the route and layout boundaries the scaffold needs.                         |
| D-06 | Use Tailwind CSS 4 with shared CSS custom properties, OS-preferred light and dark mode, system typography, and semantic HTML.                                           | Theme behavior is centralized. The build can run without loading remote fonts or a component library.                                                        |
| D-07 | Use ESLint, Prettier, Vitest, and Playwright Chromium. Provide a read-only GitHub Actions workflow for installation, checks, build, and a production-server smoke test. | The same scripts run on a developer machine and in CI. They exercise the token rules and the actual rendered route.                                          |
| D-08 | Keep private originals and local artifacts outside version control. Use Git commits as reversible checkpoints.                                                          | Authorized sessions can pick up the work using the same project history and evidence.                                                                        |
| D-09 | Use Next.js's bundled Webpack in the development and production scripts.                                                                                                | The Turbopack CSS worker hit a local port-binding error in this environment. Bundled Webpack completed the build and keeps the local and CI scripts aligned. |

## Proposed for later review

| ID   | Option                                                                                                                                       | Evidence or decision needed                                                           |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| P-01 | Start with a synthetic-fixture path for the assessment walkthrough. Consider a human-reviewed draft flow if the official scope calls for it. | Required product workflow, demo expectations, and allowed actions                     |
| P-02 | Consider Supabase/Postgres for persistent state and auth.                                                                                    | Required entities, actor permissions, tenancy, persistence, and retention             |
| P-03 | Consider the AI SDK behind a typed server-side boundary.                                                                                     | AI responsibilities, approved provider and data handling, and evaluation rubric       |
| P-04 | Consider a hosted preview.                                                                                                                   | Authorized host, access policy, cost approval where applicable, and submission format |
