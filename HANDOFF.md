# SIGNAL Discovery and Eligibility handoff

## Current state

P2-01 and P2-02 implement the local synthetic discovery workflow. A seeded operator can sign in at `/sign-in`, run a keyword or hashtag search, inspect the source, and reopen the stored run from `/history`. The root smoke page links to Discovery. The product pages use the existing tokens and remain provisional pending the supplied prototype. [Requirements](docs/REQUIREMENTS.md) · [UX design](docs/UX-DESIGN.md)

The first migration creates runs and audit events. The second adds source snapshots, memberships and transactional finalization. Owner-only RLS covers reads. Service-only invoker functions enforce idempotency, one active run per operator, rate limits, leases and atomic commits. A later partial failure keeps valid earlier results. Every fictional source is labeled. [Database](docs/DATABASE.md) · [Decisions D-18 and D-19](DECISIONS.md#database-and-discovery-implementation-decisions)

P2-03 adds `eligibility-v1` and an explicit assessment action on the selected conversation. The local policy records Eligible, View-only or Excluded with closed reasons and validated UTF-16 evidence ranges. A source change clears archived evidence and removes the old decision from the current UI. Every current decision is scoped to its owner, source version and policy version. [Eligibility decision](DECISIONS.md#eligibility-implementation-decision) · [Testing](docs/TESTING.md#p2-03-eligibility-checkpoint)

## Run and verify

Use Node.js 22.23.5 and the pinned Supabase CLI v3.5.0. Start the native stack on loopback, run `npm run db:migrate`, and then run `npm run seed:local`. Migration files use `YYYYMMDD_NNN_description.sql`. Sign in with an operator from the ignored `.local/operators.env` file and search for `term #lifeinsurance`. The fixture search returns three distinct sources and one duplicate. [Local Supabase setup](docs/DEPLOYMENT.md#local-supabase-for-discovery) · [Test commands](docs/TESTING.md#database-and-discovery-checkpoint)

The development log records the verification matrix, browser restart check, review findings and Git checkpoint. [Development log](docs/AI-DEVELOPMENT-LOG.md)

Search `life insurance` for the current eligibility demo. Open the term-comparison, class-project and vulnerable-context fixtures and select **Assess conversation**. Confirm the outcome, evidence and reason labels, then reload and apply the eligibility filter. [P2-03 verification](docs/TESTING.md#p2-03-eligibility-checkpoint)

## Open gates

| Gate                                 | Current state                                                                                                                                                                                                                               |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Live discovery (L2-01)               | Synthetic discovery is enabled. Bluesky is the first candidate. Written permission, scoped test access, data-handling and deletion approval, and P2-07 evidence remain open. [Platform evidence](docs/PLATFORM-RESEARCH.md#activation-gate) |
| Prototype and separate specification | The original assignment and supporting presentation were reviewed. The separate specification and prototype and the replies to the December 4 clarification questions remain open. [Source register](docs/REQUIREMENTS.md#source-register)  |
| Model and deployment                 | Model, processing boundary, hosted access and jurisdiction remain owner decisions. The December 12 hand-in date was rechecked against the source email. Cutoff time and time zone remain unspecified. [Delivery](docs/DELIVERY.md)          |

## Next implementation action

No implementation ticket is active. The next ticket is **P2-04 · Generate a validated contextual draft**, pending owner authorization to start. P2-03 is complete and supplies the current eligibility assessment. Real inference also requires approval of the runtime, model, and processing boundary. [Ticket](docs/BACKLOG.md#p2-04--generate-a-validated-contextual-draft) · [Verified ticket status](TASKS.md#phase-2)

Start with the fixture draft output contract and tests that accept a current `eligibility-v1` eligible assessment and refuse stale, view-only or excluded assessments. Then implement the local fixture adapter and pending-draft transaction. [AI rules](docs/AI-PROCESSING.md) · [Fixtures](docs/TESTING.md#synthetic-evaluation-fixtures)

Use `tdd` and `codebase-design` for the draft contract and Supabase guidance for the draft transaction and owner isolation.
