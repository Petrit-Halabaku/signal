# SIGNAL

SIGNAL is the Social Listening Outreach Agent project for the Amanet technical assessment. The running app is the Phase 0 engineering foundation. Phase 1 reconciles the original assessment brief and specifies the product, provider approvals, architecture and implementation backlog. The product prototype remains outstanding.

## Run locally

Use Node.js from [.nvmrc](.nvmrc) and npm 10.9.9. Install and start the app from the repository root.

```sh
npm ci
NEXT_TELEMETRY_DISABLED=1 npm run dev -- --hostname 127.0.0.1
```

Open [localhost:3000](http://localhost:3000). Phase 0 runs without credentials. [.env.example](.env.example) documents the optional tooling setting.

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

Playwright starts the production build on loopback port 3100 and shuts it down after the run. See [testing](docs/TESTING.md) for check boundaries and [deployment](docs/DEPLOYMENT.md) for CI.

## Continue the project

Read [AGENTS.md](AGENTS.md), [HANDOFF.md](HANDOFF.md), and [TASKS.md](TASKS.md). Use the [documentation index](docs/README.md) for the source register, decisions, and engineering notes.
