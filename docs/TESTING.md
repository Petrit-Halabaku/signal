# Testing

Use the Node.js version in `.nvmrc`. Install from the lockfile and use the repository scripts from the root.

| Check         | Command                                   | Coverage                                                                                               |
| ------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Dependencies  | `npm ci`                                  | Clean install from the lockfile                                                                        |
| TypeScript    | `npm run typecheck`                       | Generates Next.js route types and checks the app and test code                                         |
| Lint          | `npm run lint`                            | ESLint checks, including Next.js and TypeScript rules                                                  |
| Format        | `npm run format:check`                    | Prettier checks source and documentation                                                               |
| Unit          | `npm test`                                | Text and focus contrast against resolved light and dark tokens                                         |
| Production    | `npm run build`                           | Compiles and prerenders the root route                                                                 |
| Browser setup | `npm exec -- playwright install chromium` | Installs the Chromium build Playwright expects                                                         |
| End to end    | `npm run test:e2e`                        | Starts the production server and checks HTTP status, semantics, theme, and viewport layout in Chromium |
| Git           | `git status --short --branch`             | Reports the branch and remaining workspace changes                                                     |

Set `NEXT_TELEMETRY_DISABLED=1` in the shell for tooling runs. Build before running Playwright. The test server uses port 3100 on loopback and requires the port to be free.

## Scope

The baseline covers the foundation route and theme settings. Future workflow tests depend on approved requirements. Keep them deterministic with labeled synthetic examples. Record commands, outcomes, failures, and environmental limitations in the [AI development log](AI-DEVELOPMENT-LOG.md).
