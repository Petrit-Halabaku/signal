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
