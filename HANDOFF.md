# SIGNAL Discovery, Eligibility and Review handoff

## Current state

P2-01 and P2-02 implement the local synthetic discovery workflow. A seeded operator can sign in at `/sign-in`, run a keyword or hashtag search, inspect the source, and reopen the stored run from `/history`. The root smoke page links to Discovery. The product pages use the existing tokens and remain provisional pending the supplied prototype. [Requirements](docs/REQUIREMENTS.md) · [UX design](docs/UX-DESIGN.md)

The first migration creates runs and audit events. The second adds source snapshots, memberships and transactional finalization. Owner-only RLS covers reads. Service-only invoker functions enforce idempotency, one active run per operator, rate limits, leases and atomic commits. A later partial failure keeps valid earlier results. Every fictional source is labeled. [Database](docs/DATABASE.md) · [Decisions D-18 and D-19](DECISIONS.md#database-and-discovery-implementation-decisions)

P2-03 adds `eligibility-v1` and an explicit assessment action on the selected conversation. The local policy records Eligible, View-only or Excluded with closed reasons and validated UTF-16 evidence ranges. A source change clears archived evidence and removes the old decision from the current UI. Every current decision is scoped to its owner, source version and policy version. [Eligibility decision](DECISIONS.md#eligibility-implementation-decision) · [Testing](docs/TESTING.md#p2-03-eligibility-checkpoint)

P2-04 adds fixture draft generation and the owner-only Review inbox. A current eligible assessment can produce one validated pending revision with execution provenance. Replay reopens the existing draft. Source changes withdraw and scrub pending text, and Review hides expired sources. [Draft decision](DECISIONS.md#fixture-draft-implementation-decision) · [Testing](docs/TESTING.md#p2-04-fixture-draft-checkpoint)

P2-05 adds validated edits, fixture regeneration and review decisions for the exact current saved revision. Review keeps earlier revisions and recorded outcomes visible to their owner within retention. A competing action can win only once, and a stale tab keeps its unsaved wording when the operator refreshes the revision. [Review decision](DECISIONS.md#draft-review-implementation-decision) · [Testing](docs/TESTING.md#p2-05-draft-review-checkpoint)

P2-06 adds operator-scoped run and audit paging, Settings and a minimal loopback readiness endpoint. Run history distinguishes stored results from currently available sources. Source-triggered withdrawal records an audit event in the same transaction. Conflict diagnostics use safe codes and request references. [Verification](docs/TESTING.md#p2-06-operations-checkpoint) · [Audit findings](docs/AI-DEVELOPMENT-LOG.md#p2-06-audit-finding-disposition)

P2-07 adds count-only local expiry previews and explicit owner-scoped purge. Expired content is hidden before purge, with accounting retained independently and ID-only audit receipts written atomically. Keyboard, axe and reflow checks passed in both themes at both widths. The pinned CLI, existing and fresh local databases and GitHub Actions passed the full fixture matrix. [Retention and accessibility evidence](docs/AI-DEVELOPMENT-LOG.md#p2-07-retention-accessibility-and-recovery)

## Run and verify

Use Node.js 22.23.5 and run `npm run db:bootstrap` for the pinned Supabase CLI v3.5.0. Start the native stack on loopback, run `npm run db:migrate`, and then run `npm run seed:local`. Migration files use `YYYYMMDD_NNN_description.sql`. Sign in with an operator from the ignored `.local/operators.env` file and search for `term #lifeinsurance`. The fixture search returns three distinct sources and one duplicate. [Local Supabase setup](docs/DEPLOYMENT.md#local-supabase-for-discovery) · [Test commands](docs/TESTING.md#database-and-discovery-checkpoint)

The development log records the verification matrix, browser restart check, review findings and Git checkpoint. [Development log](docs/AI-DEVELOPMENT-LOG.md)

Search `life insurance` and assess the term-comparison, class-project and vulnerable-context fixtures. On the eligible term-comparison fixture, select **Generate fixture draft**. In Review, save an edit, consult the source and evidence, check the confirmation, and approve the exact saved revision. Open a second eligible fixture to test regeneration and rejection with a listed reason. Reload to verify the recorded outcome. [Verification](docs/TESTING.md#p2-05-draft-review-checkpoint)

## Open gates

| Gate                                 | Current state                                                                                                                                                                                                                                                                                                                                                                               |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Live discovery (L2-01)               | Synthetic discovery is enabled. Bluesky is the first candidate. P2-07 evidence is recorded. Written permission, scoped test access, and data-handling and deletion approval remain open. [Platform evidence](docs/PLATFORM-RESEARCH.md#activation-gate)                                                                                                                                     |
| Prototype and separate specification | The original assignment and supporting presentation were reviewed. The separate specification and prototype and the replies to the December 4 clarification questions remain open. [Source register](docs/REQUIREMENTS.md#source-register)                                                                                                                                                  |
| Model and deployment                 | Fixture drafting is verified. M1 also blocks real-world operator-authored outreach. Real inference awaits M1 and L6 remediation and runtime, model and processing-boundary approval. Hosted access and jurisdiction remain owner decisions. The December 12 hand-in date was rechecked against the source email. Cutoff time and time zone remain unspecified. [Delivery](docs/DELIVERY.md) |

## Next implementation action

**P2-08 · Rehearse and package submission** has verified local artifacts. The owner accepted the PDF and approved a private-repository strategy, full history and a fixture-only fallback. GitHub currently reports the remote as public. P2-08 remains open until the owner resolves private reviewer access and delivery details. The next action is to confirm the intended private repository and separately authorize any required changes. L2-01 remains the next conditional backlog ticket and its external prerequisites are outstanding. [Delivery checklist](docs/DELIVERY.md#owner-delivery-access-review)

Codex is unavailable until December 11, 2026. Claude Code continues as the implementation agent under the owner's handoff authorization. The final P2-08 preparation commit `c73050a` passed CI run [47678422395](https://github.com/Petrit-Halabaku/signal/actions/runs/47678422395). [Handoff reconciliation](docs/AI-DEVELOPMENT-LOG.md#december-6-2026--claude-code-handoff-reconciliation)
