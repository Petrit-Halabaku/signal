# P2-03 · Assess and explain eligibility

```text
## Goal

Codex, deliver P2-03 in the SIGNAL checkout. A signed-in operator can explicitly assess an owned synthetic conversation and reopen a versioned eligibility decision with reasons and grounded evidence.

## Context

P2-01 and P2-02 already provide discovery, source versions and owner-scoped persistence. Read AGENTS.md, TASKS.md, HANDOFF.md, P2-03 in docs/BACKLOG.md, D-14 through D-16 in DECISIONS.md, and the relevant sections of docs/AI-PROCESSING.md, docs/API.md, docs/DATABASE.md and docs/TESTING.md.

## Actions and constraints

Start with deterministic cases E-01 through E-14. Implement the eligibility-v1 policy in src/domain, the local assessment adapter in src/server/ai, a narrow assessment workflow and persistence transaction, and an explicit action and panel on the existing conversation detail. Preserve the source, membership and version boundaries. Commit one immutable decision per current policy and source version. Persist exact UTF-16 evidence offsets, use closed reasons, and enforce owner visibility and replay checks.

Use the committed design tokens, local Supabase and synthetic fixtures. The migration follows YYYYMMDD_NNN_description.sql. Real sources, external inference, paid services, draft generation, sending, and hosted mutations are outside this ticket.

## Done

Explicit fixture questions pass with literal evidence. Ambiguity, education and life events stay view-only. Vulnerability, minors and instructions close eligibility without an adapter call. Cross-owner, stale, expired and fabricated inputs fail safely. Check replay, source changes, migration history, row policies and the Chromium assessment path. Run npm test, npm run test:integration, npm run typecheck, npm run lint, npm run format:check, npm run build, and npm run test:e2e.

Update TASKS.md, HANDOFF.md, relevant decisions and the AI development log with observed outcomes and remaining gates. Create a local checkpoint when verified. Report the next action and stop before P2-04.
```

Target agent · Codex. This task brief uses the existing requirements, domain and evaluation sources for acceptance.
