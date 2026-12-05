# Assessment delivery

| Milestone            | Timing or status                                                                                                                                                                                  |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Phase 0              | Engineering foundation verified locally                                                                                                                                                           |
| Phase 1              | Requirements reconciled with the original assignment, technical design and implementation backlog specified                                                                                       |
| Clarification window | First 48 hours after receipt. Owner sent questions December 4, 2026. Answers remain open.                                                                                                         |
| Internal completion  | December 9, 2026                                                                                                                                                                                  |
| Grace                | December 10–11, 2026                                                                                                                                                                              |
| External hand-in     | Reply to the original assessment email by December 12, 2026. Rechecked the source email on December 5. It also says seven days from December 4. The cutoff time and time zone remain unspecified. |
| Live walkthrough     | 30 minutes after submission, including a small live change                                                                                                                                        |

## Submission package

- A working app with fresh-clone instructions, a reproducible synthetic sample and documented service/tool requirements. Include any approved live provider access instructions separately and disclose unavailable modes.
- Short video of at most five minutes. Show the synthetic label, query, attributed result, excluded example, context-aware draft and approval or rejection. Open a recent run and show one recoverable failure. Verify duration and access before delivery.
- Git repository with complete engineering history and reviewer access. Keep originals, correspondence, in-use keys and user data out of tracked history.
- One-page technical write-up. Explain the architecture and alternatives, concrete failures and detection signals, the best next changes with one additional month, and actual AI contributions and mistakes with examples from the development log. [Test signals](TESTING.md#evaluation-metric-and-release-gates)
- Owner submits the reviewed package in the required channel. Confirm demo/application access, cutoff and any requested artifact format. [Source register](REQUIREMENTS.md)

## Internal execution proposal

Use these dates to schedule work and allocate time. The [backlog](BACKLOG.md) defines implementation order and dependencies, [TASKS.md](../TASKS.md) records status, and [HANDOFF.md](../HANDOFF.md#next-implementation-action) identifies the next ticket.

| Target         | Working slice                                                                                            |
| -------------- | -------------------------------------------------------------------------------------------------------- |
| December 5     | P2-01 and P2-02. Local identity, persistent run, synthetic discovery.                                    |
| December 6     | P2-03 and P2-04. Eligibility, grounded drafts and test inference approval if available.                  |
| December 7     | P2-05 and P2-06. Review decisions, history, settings and diagnosable failure.                            |
| December 8     | P2-07. Accessibility, expiry and fault tests. Consider a permitted live adapter after the critical path. |
| December 9     | P2-08. Fresh run, short demo, technical write-up and rehearsal.                                          |
| December 10–11 | Buffer for owner review and verified recoveries.                                                         |

## Walkthrough outline

1. Minutes 0–5. Explain the job to be done, verified requirements, provider decision and synthetic labels.
2. Minutes 5–12. Show keyword/hashtag discovery, source provenance, eligibility, excluded context and absence of external outreach.
3. Minutes 12–19. Generate, edit and approve an eligible draft. Show rejection, state version and owned audit history.
4. Minutes 19–24. Trace one request through policy, storage and model contracts. Show stale state, model failure or deletion recovery in controlled fixtures and cite actual verification.
5. Minutes 24–30. Make one reversible change to a reason label or synthetic fixture, run the focused test and explain the boundary it affects.

With one additional month, prioritize an approved provider and deletion verification, a larger labeled evaluation set and failure monitoring. Add team collaboration only if the owner confirms the roles and governance. [Backlog](BACKLOG.md)
