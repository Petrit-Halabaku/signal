# SIGNAL

SIGNAL helps a life-insurance operations team evaluate a conversation and prepare a grounded reply for human review. This repository provides a working **fixture-mode** app (Path A). An optional local model mode (Path B) runs one owner-approved model, IBM Granite 4.2 3B, on the same computer over the same synthetic data. A seeded operator can search fictional conversations, inspect the original fixture text, assess eligibility, edit or regenerate a fixture draft, and record a decision on the exact saved revision. Search History keeps owned runs and audit events accessible within retention.

## Architecture

The app uses Next.js App Router, React, strict TypeScript and Tailwind CSS. Server actions verify the operator and call typed discovery and review workflows. A read-only adapter returns synthetic records. Deterministic policy gates assess those records and a fixture adapter maps eligible evidence to sample wording. In Path B, a loopback-only adapter asks the local model for structured output, and its drafts pass the same validation and draft policy. Supabase Auth and PostgreSQL store owned runs, assessments, revisions and audit receipts. Row-level security protects reads. Service-only transactions check ownership, exact revision, replay keys and leases before writing. [Architecture](docs/ARCHITECTURE.md) · [Database](docs/DATABASE.md)

## Start from a fresh clone

This is **Path A**, the default fixture mode. It downloads no model and needs no model configuration.

The repository is public, so cloning needs no GitHub account. Set `SIGNAL_REVIEWER_REPO_URL=https://github.com/Petrit-Halabaku/signal.git` before running the commands.

Use Git, Node.js **22.23.5** from `.nvmrc`, npm **10.9.9**, and the PostgreSQL client `psql`. Clone with full history. The checksum-pinned Supabase v3.5.0 bootstrap supports Apple silicon macOS and Linux x64 with the managed native runtime. Ports **55321** (API), **55322** (PostgreSQL), and **3000** (app) must be available on loopback. CI browser checks also use local ports **3100**, **3101**, **3102** and **3191**. [Native prerequisites and overrides](docs/DEPLOYMENT.md#local-supabase-for-discovery)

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

Open [SIGNAL sign-in](http://127.0.0.1:3000/sign-in). The seed command creates two fictional operators, verifies both logins, and writes credentials to ignored `.local/operators.env` and local service settings to ignored `.env.local`. You can also select **Create an account** to register with a name, email and password ([D-35](DECISIONS.md#operator-self-registration-decision)). The app uses generated loopback keys. Keep these files on the machine that ran the seed.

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

## Path B · Optional local model mode

Path A needs none of this. The owner approved exactly one local model for synthetic data only ([D-32](DECISIONS.md#local-model-pilot-decision), [D-33](DECISIONS.md#local-model-pilot-acceptance)). Real or live data, hosted models, paid inference and outreach are not authorized.

Only Apple silicon macOS is verified, on an Apple M2 Pro with 16 GB of memory. The start script pins the SHA-256 values of the macOS arm64 runtime, so it refuses any other build. Other platforms would need a different llama.cpp asset and new pinned values. The weights take about 2.2 GB of disk, and the runtime used up to about 2.4 GB of memory in the pilot.

| Item    | Pinned value                                                                                                                                                                                                                                                                                          |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Model   | IBM Granite 4.2 3B instruct, [`ibm-granite/granite-4.2-3b`](https://huggingface.co/ibm-granite/granite-4.2-3b) at revision `4e9c275e232f10211ec88644d106a1f6a1b60e06`, Apache-2.0                                                                                                                     |
| Weights | `granite-4.2-3b-Q4_K_M.gguf` from IBM's [`ibm-granite/granite-4.2-3b-GGUF`](https://huggingface.co/ibm-granite/granite-4.2-3b-GGUF) at revision `c40945d71cd90f249a56985e8155551a9188dc30`. 2,244,011,552 bytes, SHA-256 `e0406663965846ae22a403456eb826ccce5f450840491f71952f18a7cb78e7d5`           |
| Runtime | llama.cpp release [`b12977`](https://github.com/ggml-org/llama.cpp/releases/tag/b12977) (version 1.1.1, commit `1579b02545274244eb159d204218d8dfab37baf0`), asset `llama-b12977-bin-macos-arm64.tar.gz`. 17,066,377 bytes, SHA-256 `3eca6041c3a4e1a42c56136c34b88c55f5dc52028b8947f3e688548de1d7b1c9` |

Download into the ignored `.local/pilot/` directory from the repository root. The weights are not stored in Git. One command does it:

```sh
npm run pilot:install
```

It runs `scripts/install-local-model.sh`, which performs the steps below. Each download stops if its checksum does not match, files already present and verified are kept, and no installation script from a download runs. To do it by hand instead:

```sh
P="$PWD/.local/pilot"
mkdir -p "$P/downloads/llama-b12977/extract" "$P/runtime/llama-b12977" "$P/models/granite-4.2-3b-GGUF-c40945d"

curl -sS --fail -L -o "$P/downloads/llama-b12977/llama-b12977-bin-macos-arm64.tar.gz" \
  https://github.com/ggml-org/llama.cpp/releases/download/b12977/llama-b12977-bin-macos-arm64.tar.gz
echo "3eca6041c3a4e1a42c56136c34b88c55f5dc52028b8947f3e688548de1d7b1c9  $P/downloads/llama-b12977/llama-b12977-bin-macos-arm64.tar.gz" | shasum -a 256 --check
gh attestation verify "$P/downloads/llama-b12977/llama-b12977-bin-macos-arm64.tar.gz" --repo ggml-org/llama.cpp
tar -xzf "$P/downloads/llama-b12977/llama-b12977-bin-macos-arm64.tar.gz" -C "$P/downloads/llama-b12977/extract"
(cd "$P/downloads/llama-b12977/extract/llama-b12977" && cp -a llama-server LICENSE libllama-server-impl.dylib \
  libllama-common.1.1.1.dylib libllama-common.1.dylib libllama-common.dylib libllama.1.1.1.dylib libllama.1.dylib libllama.dylib \
  libmtmd.1.1.1.dylib libmtmd.1.dylib libmtmd.dylib libggml.1.2.0.dylib libggml.1.dylib libggml.dylib \
  libggml-base.1.2.0.dylib libggml-base.1.dylib libggml-base.dylib libggml-metal.1.2.0.dylib libggml-metal.1.dylib libggml-metal.dylib \
  libggml-cpu.1.2.0.dylib libggml-cpu.1.dylib libggml-cpu.dylib libggml-blas.1.2.0.dylib libggml-blas.1.dylib libggml-blas.dylib \
  libggml-rpc.1.2.0.dylib libggml-rpc.1.dylib libggml-rpc.dylib "$P/runtime/llama-b12977/")

R=c40945d71cd90f249a56985e8155551a9188dc30
curl -sS --fail -L -o "$P/models/granite-4.2-3b-GGUF-c40945d/granite-4.2-3b-Q4_K_M.gguf" \
  "https://huggingface.co/ibm-granite/granite-4.2-3b-GGUF/resolve/$R/granite-4.2-3b-Q4_K_M.gguf"
echo "e0406663965846ae22a403456eb826ccce5f450840491f71952f18a7cb78e7d5  $P/models/granite-4.2-3b-GGUF-c40945d/granite-4.2-3b-Q4_K_M.gguf" | shasum -a 256 --check
```

`gh attestation verify` checks GitHub's build provenance for the runtime and needs the GitHub CLI. The model repository also publishes an IBM `model.sig` signature, which the pilot checked against its bundled certificate. [Provenance details](docs/AI-PROCESSING.md#pinned-model-runtime-and-adapter)

Start the runtime, check it, and start SIGNAL in model mode. The start command checks all 12 pinned SHA-256 values first, then serves only `127.0.0.1:9931` with one slot, a 4,096-token context, thinking off, and no web UI, tools or downloads.

```sh
npm run pilot:runtime start      # Ready after N s (pid P, log L).
npm run pilot:runtime status     # Running (pid P). Then the 127.0.0.1:9931 listener.
curl -s http://127.0.0.1:9931/health   # {"status":"ok"}
SIGNAL_DRAFT_ENGINE=model SIGNAL_DRAFT_MODEL=granite-4.2-3b-q4-k-m npm run start -- --hostname 127.0.0.1
```

Settings must show **Configured · Approved local model**. An eligible conversation then offers **Generate local model draft**, and Review labels each revision **Local model draft** with a provenance note. If the runtime stops, Settings shows **Unavailable · Local model runtime is not running** and generation stays disabled. SIGNAL never falls back to another model.

To return to fixture mode, stop SIGNAL and start it again without the two variables, or with `SIGNAL_DRAFT_ENGINE=fixture`. Then run `npm run pilot:runtime stop`. Settings shows **Configured · Fixture mode**, and earlier local model revisions stay labeled in history.

The existing limits apply in both modes: one attempt at a time, six per run and 20 per operator per UTC day, a six-second deadline per attempt inside a 12-second lease, and zero spend. Human review stays mandatory. In the pilot, two of the three eligible conversations produced inaccurate or misleading wording that passed every automated check. [Pilot results](docs/AI-PROCESSING.md#local-model-pilot)

## Capability and delivery boundaries

Discovery searches an included fictional dataset. Drafts come from a deterministic fixture adapter by default. The owner accepted one local model as a bounded technical verification over the same synthetic data only (D-33). It needs locally downloaded weights and stays off unless configured. [Path B](#path-b--optional-local-model-mode) · [Local model pilot](docs/AI-PROCESSING.md#local-model-pilot) The approval action records a review decision, and the app offers no delivery action. Live public-source acquisition and hosted reviewer access need separate approval and evidence. The approved prototype and clarifications remain outstanding. The automated content checks have known residual limits, so human review stays mandatory. [Original requirement coverage](docs/REQUIREMENTS.md#verified-assignment-requirements) · [Privacy](docs/PRIVACY.md)

See [Delivery](docs/DELIVERY.md) for the timed demo and submission decisions, and [Handoff](HANDOFF.md) for the current checkpoint. Use [AGENTS.md](AGENTS.md) and [TASKS.md](TASKS.md) when continuing work.

## Licence

SIGNAL is source-available under the [PolyForm Noncommercial License 1.0.0](LICENSE.md). You may read, run, and change it for noncommercial purposes, including personal study, research, and evaluation. Commercial use is not permitted without separate written permission from the copyright holder. Third-party dependencies keep their own licences.
