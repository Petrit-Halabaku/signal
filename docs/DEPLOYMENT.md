# Deployment

## Local production

```sh
export NEXT_TELEMETRY_DISABLED=1
npm ci
npm run build
npm run start -- --hostname 127.0.0.1
```

The local build uses the Webpack bundled with Next.js and requires zero service credentials. The environment template lists the optional tooling setting and should gain provider entries only when those integrations are approved.

## Continuous integration

`.github/workflows/ci.yml` defines a GitHub Actions run for pull requests and pushes to `main`. It installs the lockfile, checks types, lint and format, runs unit tests, builds the app, installs Chromium, and runs the browser smoke tests. Check Actions on the pushed branch and record the result with the checkpoint.

## Delivery environment

Hosting, preview access, deployment region, secret storage, and external service provisioning are open. Confirm the submission format and authorized provider first. [Requirements Q-07](REQUIREMENTS.md)

## Proposed Phase 2 local environment

- Use a disposable local Supabase instance and the existing Node/npm versions. Verify CLI help before using local commands. In P2-01, initialize local config, start approved local Docker services, create migrations through the CLI, reset explicitly against the local DB, and seed fictional accounts. Record working start/reset/seed commands in the handoff.
- Docker Engine 29.9.3 responded in Phase 1. The installed Supabase CLI v2.105.0 reported a macOS signature issue and was killed. The checksum-matched official v2.105.0 release binary also exited 137. Use a verified official release if that installation fails. An isolated official v3.5.0 checksum check, `supabase --version` and `supabase db --help` succeeded. The temporary binaries were cleaned up. [CLI release](https://github.com/supabase/cli/releases/tag/v3.5.0) · [Local development](https://supabase.com/docs/guides/local-development)
- Configure local Auth with seeded testing users and bind the app to loopback. Store secrets only in ignored local configuration. Enable synthetic provider and fixture inference without external credentials. A model endpoint, remote Supabase and Vercel deployment each require separate approval before activation.
- CI starts with the existing checks. Add local database and product browser tests when the first slice supplies the necessary setup. Keep CI free of production keys and real-user records.

## Hosted preview decision

Vercel and a hosted Supabase project are candidates after the owner approves account, spend, region, access and scope. Validate protected access, secure cookies, role grants, application/database region, timeout and daily quotas, local migration parity, backup retention, and a rollback from the reviewed commit. Keep the local fixture path as the reproducible assessment option. [Decisions P-04 and D-12](../DECISIONS.md)
