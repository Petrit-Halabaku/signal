# SIGNAL tasks

## Phase 0

- [x] Inspect workspace, source candidates and skill inventory.
- [x] Establish shared instructions, decisions, glossary and docs.
- [x] Establish the app, design tokens, verification tooling and CI.
- [x] Run the verification matrix and create the foundation commit.

## Phase 1

| ID   | Task                                                             | Status and evidence                                                                                                                                                                 |
| ---- | ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T-01 | Find and verify the original assessment and supporting documents | Done. Original brief, email and presentation reviewed. [Source register](docs/REQUIREMENTS.md)                                                                                      |
| T-02 | Review the supplied prototype and separate product specification | Waiting on input. Product page plans remain provisional. [UX design](docs/UX-DESIGN.md)                                                                                             |
| T-03 | Reconcile requirements and unanswered stakeholder questions      | Phase 1 reconciliation done. Pending stakeholder replies and decisions remain in the source register. [Requirements](docs/REQUIREMENTS.md#open-decisions-and-conservative-defaults) |
| T-04 | Specify the first walkthrough-ready product slice                | Done. [P2-01](docs/BACKLOG.md#p2-01--sign-in-and-persist-a-synthetic-run)                                                                                                           |
| T-05 | Research providers and document the permitted path               | Done. Seven reviews, conditional live candidates and synthetic default. [Platform research](docs/PLATFORM-RESEARCH.md)                                                              |
| T-06 | Specify system, data, AI, UX and verification design             | Done. [Documentation index](docs/README.md)                                                                                                                                         |
| T-07 | Build the dependency-ordered implementation and delivery backlog | Done. [Backlog](docs/BACKLOG.md)                                                                                                                                                    |
| T-08 | Reverify foundation and Phase 1 document consistency             | Done. [Development log](docs/AI-DEVELOPMENT-LOG.md)                                                                                                                                 |

## Project tooling

- [x] Install `prompt-master` for Codex and Claude Code and verify both project skill paths. [Skill inventory](docs/SKILLS.md#project-local-installation)
- [x] Document the shared Prompt Engineering Protocol and Roadmap and Backlog Synchronization Protocol and verify the Claude Code import. [Shared instructions](AGENTS.md) · [CLAUDE.md](CLAUDE.md)
- [x] Prepare and review the P2-01 Codex prompt with `prompt-master`. [Execution prompt](docs/prompts/phase-2/p2-01-codex.md)
- [x] Adopt date-and-sequence migration filenames and verify both fresh installation and compatibility with the existing local stack. [Migration workflow](docs/DEPLOYMENT.md#local-supabase-for-discovery)

## Phase 2

The [implementation backlog](docs/BACKLOG.md) defines the tickets, dependencies and acceptance criteria. This tracker records completion evidence and blockers. Tickets without a status entry are queued, with priority and dependencies in the backlog.

- [x] **P2-01 · Sign in and persist a synthetic run.** Applied the run migration locally, seeded two fictional operators, and verified replay, isolation, and reopening after a production app restart. [Ticket](docs/BACKLOG.md#p2-01--sign-in-and-persist-a-synthetic-run) · [Development log](docs/AI-DEVELOPMENT-LOG.md)
- [x] **P2-02 · Discover and reopen attributable results.** Verified keyword and hashtag matching, deduplication, source detail and Search History, partial and failed runs, and a linked retry from an expired run. [Ticket](docs/BACKLOG.md#p2-02--discover-and-reopen-attributable-results) · [Testing](docs/TESTING.md#database-and-discovery-checkpoint)
- [x] **P2-03 · Assess and explain eligibility.** Verified `eligibility-v1` against E-01–E-14. The conversation panel shows the owned current outcome, reasons and literal evidence. Tests cover replay, forged access, source changes and expiry. [Tests](docs/TESTING.md#p2-03-eligibility-checkpoint) · [Execution brief](docs/prompts/phase-2/p2-03-codex.md)
- [x] **P2-04 · Generate a validated contextual draft.** Fixture scope verified. An eligible conversation creates one grounded pending draft in Review. Tests cover invalid output, owner isolation, replay, attempt limits, and stale or expired sources. The identified M1 policy gaps are remediated by `draft-policy-v2` (D-29). Residual paraphrase misses remain, so human review stays mandatory and real-world outreach still requires authorization. L6 made validation and approval engine-independent (D-30) and passed CI at `1cf8946`. Its follow-up `f6c8b19` records the evidence each revision cited (D-31) and passed CI run [47779446621](https://github.com/Petrit-Halabaku/signal/actions/runs/47779446621). The owner-authorized local model pilot (D-32) verified genuine inference over synthetic data through the application. Granite 4.2 3B ran on a pinned llama.cpp runtime at `127.0.0.1:9931`. All 60 standalone outputs for the eligible conversations were valid, with a p95 of 2.93 s. Five genuine drafts went through the production build, covering approval, rejection, a timeout, source-change withdrawal and fixture rollback, all on loopback and at zero spend. The pilot commit `2c49f5b` passed CI run [47796680931](https://github.com/Petrit-Halabaku/signal/actions/runs/47796680931), which needs neither weights nor a runtime. Still open: the owner must confirm the evaluation bar, which is recorded only as suggested, before the pilot counts as an accepted activation. One pilot draft is pending the owner's own review. [Tests](docs/TESTING.md#p2-04-fixture-draft-checkpoint) · [M1 checkpoint](docs/TESTING.md#m1-draft-policy-v2-checkpoint) · [L6 checkpoint](docs/TESTING.md#l6-engine-independent-draft-checkpoint) · [Pilot checkpoint](docs/TESTING.md#p2-04-local-model-pilot-checkpoint) · [Pilot results](docs/AI-PROCESSING.md#local-model-pilot) · [Development log](docs/AI-DEVELOPMENT-LOG.md#december-5-2026--codex--p2-04-fixture-draft-generation)
- [x] **P2-05 · Edit and decide a draft.** Fixture review verified. Edits and successful regeneration supersede the exact pending revision. Failed regeneration and stale tabs preserve the saved revision. Approval and rejection each bind the recorded wording, decision and audit receipt. [Tests](docs/TESTING.md#p2-05-draft-review-checkpoint) · [Development log](docs/AI-DEVELOPMENT-LOG.md#december-5-2026--codex--p2-05-fixture-draft-review)
- [x] **P2-06 · Inspect history, provider status and health.** Verified operator-scoped run and audit history, fixture status, minimal readiness and mandatory audit remediation. P2-07 records the local L1 and L5 follow-up. The identified M1 policy gaps are remediated by `draft-policy-v2` (D-29). L6 is remediated locally (D-30), and the D-32 local model pilot verified genuine inference over synthetic data. [Tests](docs/TESTING.md#p2-06-operations-checkpoint) · [Audit findings](docs/AI-DEVELOPMENT-LOG.md#p2-06-audit-finding-disposition)
- [x] **P2-07 · Verify accessibility, retention and recovery.** Verified local expiry, accounting detachment, audit integrity, restart and keyboard access in fixture mode. Existing and fresh local stacks and mandatory database-backed CI passed. [Ticket](docs/BACKLOG.md#p2-07--verify-accessibility-retention-and-recovery) · [Evidence](docs/AI-DEVELOPMENT-LOG.md#p2-07-retention-accessibility-and-recovery)
- [ ] **P2-08 · Rehearse and package submission.** Local preparation verified. One-page write-up, 4:45 recording, fresh clone and timed technical rehearsal are ready for owner review. The owner approved the private-repository strategy and fixture fallback. The current remote is public, and delivery access remains open. R-09 remains outstanding. Local real-model evidence for R-10 now exists (D-32), but the PDF and recording still show fixture mode only, and the owner must confirm the evaluation bar. [Ticket](docs/BACKLOG.md#p2-08--rehearse-and-package-submission) · [Delivery](docs/DELIVERY.md)
- [ ] **L2-01 · Verify and enable one live source.** Blocked. [Open gates](HANDOFF.md#open-gates)

See the [handoff](HANDOFF.md#next-implementation-action) for the current checkpoint and the next ticket's prerequisites.

Internal completion target is December 9, 2026. Reserve December 10–11 as grace. The email names December 12 for submission. [Delivery](docs/DELIVERY.md)
