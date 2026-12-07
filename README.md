# SIGNAL

SIGNAL helps a life-insurance operations team evaluate a conversation and prepare a grounded reply for human review. This repository provides a working **fixture-mode** app. A seeded operator can search fictional conversations, inspect the original fixture text, assess eligibility, edit or regenerate a fixture draft, and record a decision on the exact saved revision. Search History keeps owned runs and audit events accessible within retention.

## Architecture

The app uses Next.js App Router, React, strict TypeScript and Tailwind CSS. Server actions verify the operator and call typed discovery and review workflows. A read-only adapter returns synthetic records. Deterministic policy gates assess those records and a fixture adapter maps eligible evidence to sample wording. Supabase Auth and PostgreSQL store owned runs, assessments, revisions and audit receipts. Row-level security protects reads. Service-only transactions check ownership, exact revision, replay keys and leases before writing. [Architecture](docs/ARCHITECTURE.md) · [Database](docs/DATABASE.md)

## Start from a fresh clone

Set `SIGNAL_REVIEWER_REPO_URL` to the approved repository URL before running the commands.

Use Git, Node.js **22.23.5** from `.nvmrc`, npm **10.9.9**, and the PostgreSQL client `psql`. For reviewer delivery, use the repository URL supplied through the approved channel and authenticate as the authorized GitHub account. Clone with full history. The checksum-pinned Supabase v3.5.0 bootstrap supports Apple silicon macOS and Linux x64 with the managed native runtime. Ports **55321** (API), **55322** (PostgreSQL), and **3000** (app) must be available on loopback. CI browser checks also use local ports **3100** and **3191**. [Native prerequisites and overrides](docs/DEPLOYMENT.md#local-supabase-for-discovery)

```sh
git clone "$SIGNAL_REVIEWER_REPO_URL" signal
cd signal
npm ci --no-audit --no-fund
npm run db:bootstrap
export SIGNAL_SUPABASE_BIN="${SIGNAL_SUPABASE_BIN:-$PWD/.local/bin/supabase}"
export SUPABASE_TELEMETRY_DISABLED=1 SUPABASE_NO_UPDATE_NOTIFIER=1
"$SIGNAL_SUPABASE_BIN" start --stack signal-loopback --runtime native --eager --preparation on-demand >/dev/null
npm run db:migrate
npm run seed:local
export NEXT_TELEMETRY_DISABLED=1
npm run build
npm run start -- --hostname 127.0.0.1
```

Open [SIGNAL sign-in](http://127.0.0.1:3000/sign-in). The seed command creates two fictional operators, verifies both logins, and writes credentials to ignored `.local/operators.env` and local service settings to ignored `.env.local`. The app uses generated loopback keys. Keep these files on the machine that ran the seed.

## Try the fixture workflow

1. Search `term #lifeinsurance` with **Synthetic Data**. Open **fixture-term-comparison**, select **Assess conversation**, and read the reason and highlighted evidence.
2. Run a separate search for `life insurance`, open **fixture-vulnerable-context**, and assess it. Its exclusion keeps draft generation unavailable. Return to the eligible source and select **Generate fixture draft**.
3. In **Review**, compare the wording with its source. Save an edit, then approve the saved revision using the attestation or reject it with a reason.
4. Open **Search History** and then **Audit events**. For a recoverable input error, enter `@invalid` in Discovery, read the feedback, then correct it to a valid query.

## Verify the fixture path

Use a second shell in the same checkout with the local database still running.

```sh
export NEXT_TELEMETRY_DISABLED=1 SUPABASE_TELEMETRY_DISABLED=1 SUPABASE_NO_UPDATE_NOTIFIER=1
npm run typecheck
npm run lint
npm run format:check
npm test
npm run test:integration
npm run build
npm exec -- playwright install chromium
SIGNAL_REQUIRE_LOCAL_FIXTURES=1 npm run test:e2e -- --project=chromium
"${SIGNAL_SUPABASE_BIN:-$PWD/.local/bin/supabase}" db advisors --stack signal-loopback --fail-on warn
```

The mandatory Chromium command fails if local fixture settings are missing. An unseeded run of `npm run test:e2e` can exercise the public foundation and skip authenticated fixtures. GitHub Actions uses mandatory database-backed tests on disposable synthetic infrastructure and installs Chromium with its operating system dependencies on Linux. [Verification matrix](docs/TESTING.md) · [Fresh-clone evidence](docs/DELIVERY.md#fresh-clone-evidence)

## Capability and delivery boundaries

Discovery searches an included fictional dataset. Drafts come from a deterministic fixture adapter by default. An owner-authorized pilot also verified one local model over the same synthetic data. It needs locally downloaded weights and stays off unless configured. [Local model pilot](docs/AI-PROCESSING.md#local-model-pilot). The approval action records a review decision, and the app offers no delivery action. Live public-source acquisition and hosted reviewer access need separate approval and evidence. The approved prototype and clarifications remain outstanding. The automated content checks have known residual limits, so human review stays mandatory. [Original requirement coverage](docs/REQUIREMENTS.md#verified-assignment-requirements) · [Privacy](docs/PRIVACY.md)

See [Delivery](docs/DELIVERY.md) for the timed demo and submission decisions, and [Handoff](HANDOFF.md) for the current checkpoint. Use [AGENTS.md](AGENTS.md) and [TASKS.md](TASKS.md) when continuing work.
