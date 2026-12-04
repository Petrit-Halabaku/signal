# SIGNAL Phase 1 handoff

## Current state

Phase 0 remains the runnable foundation. The Phase 1 specification and backlog are complete. The shared Prompt Engineering Protocol and the P2-01 Codex prompt are ready. Phase 2 implementation awaits the owner's explicit authorization.

The original assignment and supporting presentation text were reviewed in the authorized mailbox. Requirements and deadline evidence are recorded in [requirements](docs/REQUIREMENTS.md) and [delivery](docs/DELIVERY.md). The separate product specification and prototype remain outstanding. The owner's clarification questions were sent December 4, 2026. Replies remain open. Keep private sources outside Git.

## Work completed

- Cross-checked the original workflow, human review, source restrictions, evaluation artifacts and walkthrough. Adopted the owner's conservative eligibility rules for explicit insurance requests and handling vulnerable contexts.
- Researched seven provider APIs and official terms. Selected synthetic data as the implementation and demonstration default. Bluesky is the first live candidate and X is the conditional second. All live use still requires permission and verification. [Platform evidence](docs/PLATFORM-RESEARCH.md)
- Proposed a local Next.js monolith with Supabase owner isolation, bounded discovery, a typed model adapter, versioned draft review and safe retention. Added the [domain model](docs/DOMAIN.md), [database design](docs/DATABASE.md), [contracts](docs/API.md), [AI specification](docs/AI-PROCESSING.md) and [review decisions](DECISIONS.md).
- Specified Discovery, Review, Search History and Settings, with an optional real-data Overview. Added threat controls, source lifecycle, fixtures, operational limits and expected verification. [Documentation index](docs/README.md)
- Recorded actual skill usage, inputs reviewed, verification and open decisions. [Skills](docs/SKILLS.md) · [Development log](docs/AI-DEVELOPMENT-LOG.md)
- Verified project-local `prompt-master` 1.8.2 in Codex and Claude Code. Claude Code's project instructions import the shared protocol. [Prompt Engineering Protocol](AGENTS.md#prompt-engineering-protocol) · [CLAUDE.md](CLAUDE.md) · [Skill verification](docs/SKILLS.md#project-local-installation)

## Recorded foundation verification

Node 22.23.5 and npm 10.9.9. Clean installation, TypeScript, lint, formatting, 20 Vitest cases and Webpack production build passed. Chromium passed both foundation scenarios on the built server. The browser run covers the smoke page and theme at desktop and mobile widths. Product, provider and model tests are backlog acceptance work. [Verification commands](docs/TESTING.md)

Docker Engine 29.9.3 responded locally. The installed Supabase CLI 2.105.0 failed signature verification and its executable was killed. A checksum-matched official v3.5.0 binary printed its version and command help from a temporary directory. Local DB start, schema verification and seeding belong to P2-01. [Tooling details](docs/DEPLOYMENT.md)

## Open gates

| Owner decision                                                         | Current work default                                                                                                  |
| ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Prototype and separate product specification                           | Provisional page behavior and existing tokens. Review with the owner before final layout sign-off.                    |
| Commercial collection, permissions, retention and downstream inference | Synthetic data only. No live platform permission or credential test established.                                      |
| Model runtime, price and processor                                     | Fixture mode. Pin and verify an approved model using only fictional inputs before claiming real inference.            |
| Identity, hosted access and jurisdiction                               | Local seeded users and owner-only rows. Hosting and real data policies need an explicit decision.                     |
| Submission cutoff and artifact access                                  | Internal December 9 target and December 10–11 grace. Email names December 12. Confirm precise timing before delivery. |

## Resume with P2-01

After the owner authorizes Phase 2, run the P2-01 prompt in Codex from the SIGNAL checkout. Start the disposable local stack checks with `docker version`, `supabase --version` and `supabase db reset --help`. [P2-01 execution prompt](docs/prompts/phase-2/p2-01-codex.md) · [P2-01 ticket](docs/BACKLOG.md#p2-01--sign-in-and-persist-a-synthetic-run) · [Local setup evidence](docs/DEPLOYMENT.md#proposed-phase-2-local-environment)

Hand back verified synthetic sign-in, persistence across restart, same-key replay and two-user isolation, or the specific local blocker. Stop at P2-01 and record the evidence before resuming the backlog.

Use the same repo handoff for authorized Codex and Claude sessions. Confirm active profile permissions before opening private inputs. Maintain continuity in the repository and keep account credentials separate.
