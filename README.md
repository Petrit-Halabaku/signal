# SIGNAL

SIGNAL is the Social Listening Outreach Agent project for the Amanet technical assessment. The local Discovery workflow lets a seeded operator search fictional conversations and reopen owned runs and sources. The [requirements](docs/REQUIREMENTS.md) record assessment evidence, provider approvals and the outstanding prototype.

## Run locally

Use Node.js from [.nvmrc](.nvmrc) and npm 10.9.9. Install and start the app from the repository root.

```sh
npm ci
NEXT_TELEMETRY_DISABLED=1 npm run dev -- --hostname 127.0.0.1
```

Open [the local app](http://127.0.0.1:3000). The foundation page runs without service credentials. To use Discovery, follow the [local Supabase setup](docs/DEPLOYMENT.md#local-supabase-for-discovery), sign in with a seeded operator and search for `term #lifeinsurance`.

## Verify

```sh
export NEXT_TELEMETRY_DISABLED=1
npm run typecheck
npm run lint
npm run format:check
npm test
npm run build
npm exec -- playwright install chromium
npm run test:e2e
```

Playwright starts the production build on loopback port 3100 and shuts it down after the run. Seed the local stack first to exercise Discovery in Chromium and run `npm run test:integration`. See [testing](docs/TESTING.md) for check boundaries and [deployment](docs/DEPLOYMENT.md) for CI.

## Continue the project

Read [AGENTS.md](AGENTS.md), [HANDOFF.md](HANDOFF.md), and [TASKS.md](TASKS.md). Use the [documentation index](docs/README.md) for the source register, decisions, and engineering notes.
