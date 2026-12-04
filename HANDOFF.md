# SIGNAL Phase 1 handoff

## Current state

Phase 0 is locally reverified and remains the runnable app. Phase 1 reconciles the original assessment, specifies the acceptance criteria and architecture, and defines the Phase 2 backlog. The repository contains planning documents and the existing smoke route. Phase 2 implementation is awaiting the owner's next instruction.

The original assignment and supporting presentation text were reviewed in the authorized mailbox. Requirements and deadline evidence are recorded in [requirements](docs/REQUIREMENTS.md) and [delivery](docs/DELIVERY.md). The separate product specification and prototype remain outstanding. The owner's clarification questions were sent December 4, 2026. Replies remain open. Keep private sources outside Git.

## Work completed

- Cross-checked the original workflow, human review, source restrictions, evaluation artifacts and walkthrough. Adopted the owner's conservative eligibility rules for explicit insurance requests and handling vulnerable contexts.
- Researched seven provider APIs and official terms. Selected synthetic data as the implementation and demonstration default. Bluesky is the first live candidate and X is the conditional second. All live use still requires permission and verification. [Platform evidence](docs/PLATFORM-RESEARCH.md)
- Proposed a local Next.js monolith with Supabase owner isolation, bounded discovery, a typed model adapter, versioned draft review and safe retention. Added the [domain model](docs/DOMAIN.md), [database design](docs/DATABASE.md), [contracts](docs/API.md), [AI specification](docs/AI-PROCESSING.md) and [review decisions](DECISIONS.md).
- Specified Discovery, Review, Search History and Settings, with an optional real-data Overview. Added threat controls, source lifecycle, fixtures, operational limits and expected verification. [Documentation index](docs/README.md)
- Recorded actual skill usage, inputs reviewed, verification and open decisions. [Skills](docs/SKILLS.md) · [Development log](docs/AI-DEVELOPMENT-LOG.md)

## Foundation verification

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

1. Open the authorized checkout and check branch, commit and state. Read [AGENTS.md](AGENTS.md), [TASKS.md](TASKS.md) and the [P2-01 ticket](docs/BACKLOG.md#p2-01--sign-in-and-persist-a-synthetic-run).
2. When Phase 2 is authorized, validate local CLI and Docker access, initialize a disposable local Supabase environment, apply the first run migration and seed fictional operator accounts.
3. Deliver one private sign-in-to-search-run path. Verify same-run replay, persistence across restart and two-user isolation. Run typecheck, lint, format, focused integration tests, build and the applicable Chromium checks, then log observed results.
4. Continue with P2-02. Review incoming stakeholder evidence as it arrives and preserve the source/approval boundaries.

Use the same repo handoff for authorized Codex and Claude sessions. Confirm active profile permissions before opening private inputs. Maintain continuity in the repository and keep account credentials separate.
