# Deployment

## Local production

```sh
export NEXT_TELEMETRY_DISABLED=1
npm ci
npm run build
npm run start -- --hostname 127.0.0.1
```

The Webpack build and foundation page run without service credentials. Discovery reads loopback Supabase configuration from `.env.local` at runtime. [.env.example](../.env.example)

Draft generation runs in fixture mode with `SIGNAL_DRAFT_ENGINE` and `SIGNAL_DRAFT_MODEL` unset. Neither needs to be set. The only other accepted configuration is the D-32 local model pilot, which sets `SIGNAL_DRAFT_ENGINE=model` and `SIGNAL_DRAFT_MODEL=granite-4.2-3b-q4-k-m`. It needs the pinned runtime from [Path B](../README.md#path-b--optional-local-model-mode), started with `npm run pilot:runtime start` and the migration `20261207_002_local_model_identity.sql`. Any other value disables generation with `AI_DISABLED`, and Settings shows the refusal. [Local model pilot](AI-PROCESSING.md#local-model-pilot) Apply `20261206_004_engine_provenance.sql` together with the L6 build. Earlier builds cannot reserve a draft attempt after it, and the L6 build cannot reserve one before it. [Configuration gate](AI-PROCESSING.md)

## Continuous integration

`.github/workflows/ci.yml` defines a GitHub Actions run for pull requests and pushes to `main`. It installs the lockfile, checks types, lint and format, runs unit tests, builds the app, installs Chromium, and runs the browser smoke tests. Check Actions on the pushed branch and record the result with the checkpoint.

## Delivery environment

Hosting, preview access, deployment region, secret storage, and external service provisioning are open. Confirm the submission format and authorized provider first. [Requirements Q-07](REQUIREMENTS.md) On December 10, 2026 the owner chose Vercel for the app, with production deployments from `main` only. [Vercel](#vercel)

## Local Supabase for Discovery

Use the official Supabase CLI v3.5.0 native runtime with PostgreSQL 17 and the PostgreSQL client `psql` for retention. The bootstrap pins the upstream release archive and its SHA-256 digest for Apple silicon and Linux x64. It checks the archive and executable version before installing to ignored `.local/bin/supabase`. Homebrew CLI 2.105.0 reportedly exited with SIGKILL on the original development host. [CLI release](https://github.com/supabase/cli/releases/tag/v3.5.0) · [Native runtime prerequisites](https://supabase.com/docs/guides/local-development/docker-and-native-runtimes)

Run from the repository root with Node.js 22 and npm 10.9.9.

```sh
npm run db:bootstrap
export SIGNAL_SUPABASE_BIN="${SIGNAL_SUPABASE_BIN:-$PWD/.local/bin/supabase}"
export SUPABASE_TELEMETRY_DISABLED=1 SUPABASE_NO_UPDATE_NOTIFIER=1
"$SIGNAL_SUPABASE_BIN" start --stack signal-loopback --runtime native --eager --preparation on-demand >/dev/null
npm run db:migrate
npm run seed:local
NEXT_TELEMETRY_DISABLED=1 npm run dev -- --hostname 127.0.0.1
```

The configured endpoints are API `127.0.0.1:55321` and PostgreSQL `127.0.0.1:55322`. Redirect startup output because it can contain generated local keys. Pass a previously downloaded official archive with `npm run db:bootstrap -- /path/to/archive.tar.gz` to verify and install it without a download. Set `SIGNAL_SUPABASE_BIN` to an independently verified CLI v3.5.0 to use that installation instead. The bootstrap checks the version of an override. The archive SHA-256 check establishes provenance for the default install.

Name migration files `YYYYMMDD_NNN_description.sql` in `supabase/migrations/`. Start at `001` on each date and increment in application order. `npm run db:migrate` supplies unique numeric versions to Supabase in a temporary directory because the CLI identifies versions using the digits before the first underscore. It retains the version IDs already applied for the two discovery migrations. [Supabase migration reference](https://supabase.com/docs/reference/cli/supabase-migration-list)

`npm run seed:local` records the local API configuration in ignored `.env.local`, generates two fictional operator passwords in ignored `.local/operators.env`, and verifies both sign-ins. A second run reuses the accounts and their passwords. Open `/sign-in`, use operator A and search `term #lifeinsurance`. Use Search History to reopen the run. Operator B has an independent history.

Use `npm run db:migrate -- --list` to check applied versions and `"$SIGNAL_SUPABASE_BIN" gen types --stack signal-loopback --schema public` to regenerate the TypeScript schema. On a confirmed empty disposable stack, use `"$SIGNAL_SUPABASE_BIN" db reset --stack signal-loopback --no-seed` before running `npm run db:migrate` and `npm run seed:local` again. Stop the stack with `"$SIGNAL_SUPABASE_BIN" stop --stack signal-loopback`.

GitHub Actions uses the same pinned bootstrap to start a disposable native loopback stack, apply migrations, seed synthetic operators, run database integration and Chromium tests and check database advisors. Run the [P2-07 verification matrix](TESTING.md#p2-07-retention-accessibility-and-recovery) locally. External inference, live discovery and hosted infrastructure each require separate approval.

## Local operational diagnostics

For local diagnostics, open Settings while signed in and check `GET /api/health` on loopback. Readiness returns a minimal 200 or 503 without a session. For a conflict or stale-source issue, capture the displayed request reference and the structured error code. Share these support fields without including source or draft text. [P2-06 verification](TESTING.md#p2-06-operations-checkpoint)

## Hosted preview decision

Vercel and a hosted Supabase project are candidates after the owner approves account, spend, region, access and scope. Validate protected access, secure cookies, role grants, application/database region, timeout and daily quotas, local migration parity, backup retention, and a rollback from the reviewed commit. Keep the local fixture path as the reproducible assessment option. [Decisions P-04 and D-12](../DECISIONS.md) The owner connected both on December 10, 2026. [Vercel](#vercel)

## Hosted Supabase project

The owner asked on December 8, 2026 to connect SIGNAL to a hosted Supabase project ([D-36](../DECISIONS.md#hosted-supabase-decision)). The app still runs on `127.0.0.1`. Only Auth and PostgreSQL move to the project, and only synthetic data goes there. Run these steps on a machine that can reach `*.supabase.co` and the Supabase pooler. The cloud agent container could not, because its network policy refused the host.

1. In the Supabase dashboard, open **Connect** and copy the **Session pooler** connection string. Create `.local/hosted-db.env` from `scripts/hosted-db.env.example`, with the password removed from the URL and placed in `SIGNAL_HOSTED_DATABASE_PASSWORD`.
2. Run `npm run db:migrate:hosted -- --list` to see what is pending, then `npm run db:migrate:hosted -- --yes`. Each file is applied in its own transaction and recorded in `supabase_migrations.schema_migrations` under the same versions the local CLI uses. A re-run applies nothing new.
3. Under **Authentication**, allow new users to sign up. Set the minimum password length to 12, and either turn off **Confirm email** or confirm each account from its email. Set the Site URL to `http://127.0.0.1:3000`.
4. Create `.local/hosted.env` from `scripts/hosted.env.example`, with `SIGNAL_SUPABASE_TARGET=hosted`, the project URL, the publishable key and the secret key.
5. Run `NEXT_TELEMETRY_DISABLED=1 npm run build`, then `npm run start:hosted`, and open `http://127.0.0.1:3000/sign-up`.
6. Optional: add `SIGNAL_BLUESKY_DISCOVERY=enabled` to `.local/hosted.env` to offer Bluesky as a read-only source, then restart. Remove the line to turn it off. [Decision D-38](../DECISIONS.md#bluesky-live-source-decision)

`npm run start` and every test command keep using the loopback stack from `.env.local`. `npm run db:retention` and `signal_maintenance.purge_expired` refuse remote connections by design. To roll back, stop `start:hosted` and delete `.local/hosted.env`. The hosted schema can be removed from the dashboard, or by deleting the project.

## Vercel

The owner connected the Vercel project `signal` to this repository on December 10, 2026 ([D-48](../DECISIONS.md#vercel-deployment-decision)). Only `main` deploys, and every push to `main` goes to production at `https://signal-rouge-one.vercel.app`. Two settings enforce this:

- `vercel.json` sets `git.deploymentEnabled` to `"**": false` and `"main": true`. A push to any other branch creates no deployment, and a pull request gets no preview. Keep `**` rather than `*`, because minimatch's `*` stops at `/` and would still deploy `fix/…` and `claude/…` branches.
- The project's Ignore Command, `[ "$VERCEL_GIT_COMMIT_REF" != "main" ]`, cancels the build for any other branch. It covers branches cut before `vercel.json` existed, which do not carry the rule. It appears under **Build and Deployment → Ignored Build Step** in the project settings; `vercel project inspect` does not list it.

Vercel runs `npm run build`, which needs no credentials. At runtime the app reads `SIGNAL_SUPABASE_TARGET=hosted`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and `SUPABASE_SECRET_KEY` from the [hosted Supabase project](#hosted-supabase-project), and optionally `SIGNAL_BLUESKY_DISCOVERY` and `SIGNAL_CONTACT_EMAIL`. The migration variables belong in `.local/hosted-db.env` only. Run `npm run db:migrate:hosted` before merging a change that needs a new migration, because the merge deploys at once. The local model listens on loopback, so Vercel reaches it only through the tunnel in [Drafting on Vercel](#drafting-on-vercel) (D-49). `package.json` pins Node.js 22 through `engines`, while the project setting says 26.x.

`vercel link --project signal` links a checkout to the project. It also writes a `VERCEL_OIDC_TOKEN` into `.env.local` and may append a duplicate `.vercel` line to `.gitignore`. To roll back production, run `vercel rollback <deployment>`; rollback stops new pushes to `main` from going live until `vercel promote <deployment>` restores automatic releases. To lift the branch rule, delete `vercel.json` and run `vercel project update signal --auto-detect ignore-command`.

## Drafting on Vercel

[D-49](../DECISIONS.md#hosted-drafting-decision) lets the production site draft with the approved model on the owner's Mac through an HTTPS tunnel. The model, weights and llama.cpp binaries stay as D-32 pins them. Drafting on the site works only while the Mac is awake and the tunnel runs; otherwise Generate shows "runtime is not running".

On the Mac, once:

1. Create the key: `openssl rand -hex 32 > .local/pilot/api-key && chmod 600 .local/pilot/api-key`.
2. Restart the runtime so it requires the key: `npm run pilot:runtime -- stop`, then `npm run pilot:runtime -- start`. It prints "Requiring the bearer key".
3. Add `SIGNAL_MODEL_KEY=` followed by the key (`cat .local/pilot/api-key`) to `.local/hosted.env` and `.env.local`, then restart the local app. Without it, the local app gets 401 from its own runtime. `npm run pilot:eval` sends no key: delete the key file and restart the runtime before running it.

The tunnel, once. It is a named Cloudflare tunnel on the owner's domain, so its address never changes:

4. In the Cloudflare dashboard, open Zero Trust → Networks → Tunnels → Create a tunnel → Cloudflared, and name it `signal-granite`. Run the install command it shows (`sudo cloudflared service install <token>`) in your own terminal, and keep the token out of the repository and of chats. cloudflared then runs as a macOS service and reconnects after a reboot.
5. Add the public hostname `granite.petrithalabaku.com` → HTTP `127.0.0.1:9931`, and under Additional application settings → HTTP Settings set **HTTP Host Header** to `127.0.0.1:9931`. llama-server refuses requests whose Host header is not loopback, and requests that carry a browser `Origin` header (403 "Cross-origin request not allowed"). Opening the address in a browser therefore shows 403, while the app's server-side requests work.
6. Check it from anywhere: `curl -s https://granite.petrithalabaku.com/health` returns `{"status":"ok"}`, and `curl -s -o /dev/null -w '%{http_code}\n' -X POST https://granite.petrithalabaku.com/v1/chat/completions -H 'content-type: application/json' -d '{}'` returns `401`. Only `/health` answers without the key; every other route returns 401.

In the Vercel project, once (Settings → Environment Variables, Production; mark the key Sensitive):

7. Set `SIGNAL_DRAFT_ENGINE=model`, `SIGNAL_DRAFT_MODEL=granite-4.2-3b-q4-k-m`, `SIGNAL_MODEL_URL=https://granite.petrithalabaku.com` and `SIGNAL_MODEL_KEY=<key>`, then redeploy production, because variables apply only to new deployments (Deployments → … → Redeploy, or `vercel redeploy signal-rouge-one.vercel.app`). `npm run tunnel:deploy -- --redeploy` sets the address and redeploys, and tries the redeploy twice because a Vercel build can fail while npm downloads a package binary.
8. Open Settings on the production site: it should show the approved local model as ready, and Generate should work on an eligible post.

Each session, run `npm run tunnel:deploy`. It starts the runtime if needed, checks that it refuses requests without the key, checks the tunnel from outside and starts `caffeinate -dims`. Without `--redeploy` it changes nothing in Vercel. On December 10, through the tunnel and the owner's VPN, a request of draft size took about 1.3 s, against 0.64 s on loopback; the first request on a new prompt took 4.4 s, inside the 6 s draft limit. [model-tunnel.sh](../scripts/model-tunnel.sh)

Keep `SIGNAL_MODEL_URL` out of `.env.local` and `.local/hosted.env`. `next start` also loads `.env.local`, so a local app with the address set drafts through the tunnel instead of loopback.

Fallback without the named tunnel: `cloudflared tunnel --http-host-header 127.0.0.1:9931 --url http://127.0.0.1:9931` opens a quick tunnel on a random `https://….trycloudflare.com` address. The address changes on every restart, Cloudflare can delete it at any time (it did on December 10), and Cloudflare rate-limits new ones. Use it with `SIGNAL_TUNNEL_URL=<address> npm run tunnel:deploy -- --redeploy`.

To stop hosted drafting, remove `SIGNAL_MODEL_URL` in Vercel and redeploy, or stop the tunnel service.
