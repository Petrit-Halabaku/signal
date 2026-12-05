# P2-03 · Assess and explain eligibility

Completed-ticket reference. See [TASKS.md](../../../TASKS.md#phase-2) for verified status and [HANDOFF.md](../../../HANDOFF.md#next-implementation-action) for the next ticket.

```text
## Preflight

Codex, apply the synchronization protocol in AGENTS.md. Reconcile this P2-03 brief with the current checkout, TASKS.md, HANDOFF.md and the ticket in docs/BACKLOG.md. If P2-03 is complete, report the recorded checkpoint and stop. Report discrepancies and verify the ticket's dependencies and explicit owner authorization before proceeding with P2-03.

## Goal

Deliver the P2-03 workflow where a signed-in operator can explicitly assess an owned synthetic conversation and reopen a versioned eligibility decision with reasons and grounded evidence.

## Context

Verify P2-02 is complete and provides discovery, source versions and owner-scoped persistence. Read D-14 through D-16 in DECISIONS.md and the relevant sections of docs/AI-PROCESSING.md, docs/API.md, docs/DATABASE.md and docs/TESTING.md.

## Actions and constraints

Start with deterministic cases E-01 through E-14. Implement the eligibility-v1 policy in src/domain, the local assessment adapter in src/server/ai, a narrow assessment workflow and persistence transaction, and an explicit action and panel on the existing conversation detail. Preserve the source, membership and version boundaries. Commit one immutable decision per current policy and source version. Persist exact UTF-16 evidence offsets, use closed reasons, and enforce owner visibility and replay checks.

Use the committed design tokens, local Supabase and synthetic fixtures. The migration follows YYYYMMDD_NNN_description.sql. Real sources, external inference, paid services, draft generation, sending, and hosted mutations are outside this ticket.

## Done

Explicit fixture questions pass with literal evidence. Ambiguity, education and life events stay view-only. Vulnerability, minors and instructions close eligibility without an adapter call. Cross-owner, stale, expired and fabricated inputs fail safely. Check replay, source changes, migration history, row policies and the Chromium assessment path. Run npm test, npm run test:integration, npm run typecheck, npm run lint, npm run format:check, npm run build, and npm run test:e2e.

Record verified outcomes, blockers and Git status using the synchronization protocol. Follow the owner's checkpoint instructions, report the next ticket from HANDOFF.md and stop after the P2-03 checkpoint or at a blocker that requires owner action.
```

Target agent · Codex. This task brief uses the existing requirements, domain and evaluation sources for acceptance.

This prompt is for an agentic tool with real system access. Review the scope locks, forbidden actions, and stop conditions before pasting. Confirm file paths, directories, and permissions match the actual project.
