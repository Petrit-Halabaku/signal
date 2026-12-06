# Deployment

## Local production

```sh
export NEXT_TELEMETRY_DISABLED=1
npm ci
npm run build
npm run start -- --hostname 127.0.0.1
```

The Webpack build and foundation page run without service credentials. Discovery reads loopback Supabase configuration from `.env.local` at runtime. [.env.example](../.env.example)

## Continuous integration

`.github/workflows/ci.yml` defines a GitHub Actions run for pull requests and pushes to `main`. It installs the lockfile, checks types, lint and format, runs unit tests, builds the app, installs Chromium, and runs the browser smoke tests. Check Actions on the pushed branch and record the result with the checkpoint.

## Delivery environment

Hosting, preview access, deployment region, secret storage, and external service provisioning are open. Confirm the submission format and authorized provider first. [Requirements Q-07](REQUIREMENTS.md)

## Local Supabase for Discovery

Use the official Supabase CLI v3.5.0 with its managed native runtime. This path was verified on Apple Silicon macOS with PostgreSQL 17. The upstream native runtime also documents supported Linux hosts. Verify the download against the release SHA-256 checksum. The installed 2.105.0 executable on the verification machine exited before running. [CLI release](https://github.com/supabase/cli/releases/tag/v3.5.0) · [Native runtime prerequisites](https://supabase.com/docs/guides/local-development/docker-and-native-runtimes)

From the repository root with Node.js 22 and npm 10.9.9:

```sh
export SUPABASE_TELEMETRY_DISABLED=1 SUPABASE_NO_UPDATE_NOTIFIER=1
supabase start --stack signal-loopback --runtime native --eager --preparation on-demand >/dev/null
npm run db:migrate
npm run seed:local
NEXT_TELEMETRY_DISABLED=1 npm run dev -- --hostname 127.0.0.1
```

The start command binds the API and database to `127.0.0.1` on ports `55321` and `55322`. Standard output is discarded because Supabase can print local keys. If the verified CLI is outside `PATH`, use its full path for direct Supabase invocations and set `SIGNAL_SUPABASE_BIN` for the migration and seed commands.

Name migration files `YYYYMMDD_NNN_description.sql` in `supabase/migrations/`. Start at `001` on each date and increment in application order. `npm run db:migrate` supplies unique numeric versions to Supabase in a temporary directory because the CLI identifies versions using the digits before the first underscore. It retains the version IDs already applied for the two discovery migrations. [Supabase migration reference](https://supabase.com/docs/reference/cli/supabase-migration-list)

`npm run seed:local` records the local API configuration in ignored `.env.local`, generates two fictional operator passwords in ignored `.local/operators.env`, and verifies both sign-ins. A second run reuses the accounts and their passwords. Open `/sign-in`, use operator A and search `term #lifeinsurance`. Use Search History to reopen the run. Operator B has an independent history.

Use `npm run db:migrate -- --list` to check applied versions and `supabase gen types --stack signal-loopback --schema public` to regenerate the TypeScript schema. On a confirmed empty disposable stack, use `supabase db reset --stack signal-loopback --no-seed` before running `npm run db:migrate` and `npm run seed:local` again. Stop the stack with `supabase stop --stack signal-loopback`.

The hosted CI workflow runs the credential-free foundation checks. The [local verification matrix](TESTING.md#database-and-discovery-checkpoint) exercises Supabase and the signed-in Chromium journey. Model endpoints, live discovery and hosted infrastructure each require their outstanding approvals.

## Local operational diagnostics

For local diagnostics, open Settings while signed in and check `GET /api/health` on loopback. Readiness returns a minimal 200 or 503 without a session. For a conflict or stale-source issue, capture the displayed request reference and the structured error code. Share these support fields without including source or draft text. [P2-06 verification](TESTING.md#p2-06-operations-checkpoint)

## Hosted preview decision

Vercel and a hosted Supabase project are candidates after the owner approves account, spend, region, access and scope. Validate protected access, secure cookies, role grants, application/database region, timeout and daily quotas, local migration parity, backup retention, and a rollback from the reviewed commit. Keep the local fixture path as the reproducible assessment option. [Decisions P-04 and D-12](../DECISIONS.md)
