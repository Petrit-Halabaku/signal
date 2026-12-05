# SIGNAL documentation

Start with [Requirements](REQUIREMENTS.md) for source evidence and [Backlog](BACKLOG.md) for the authoritative ticket definitions. [Handoff](../HANDOFF.md) records the current checkpoint and exact next implementation action.

| Topic                       | Document                                                          | Maintains                                                          |
| --------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------ |
| Product and source evidence | [Requirements](REQUIREMENTS.md)                                   | Verified assignment, proposed MVP, open decisions and acceptance   |
| Provider feasibility        | [Platform research](PLATFORM-RESEARCH.md)                         | Official search capability, permission, risk, cost and test status |
| System architecture         | [Architecture](ARCHITECTURE.md)                                   | Current scaffold, proposed modules, adapters and limits            |
| Domain                      | [Domain model](DOMAIN.md)                                         | Entities, ownership and state transitions                          |
| Persistence                 | [Database](DATABASE.md)                                           | Proposed schema, constraints, RLS, transactions and expiry         |
| Interface                   | [Application contracts](API.md)                                   | Typed page reads, mutations, errors, health and replay             |
| AI                          | [AI processing](AI-PROCESSING.md)                                 | Eligibility policy, prompts, validation and execution budgets      |
| Privacy and security        | [Privacy](PRIVACY.md) · [Security](SECURITY.md)                   | Data handling and threat model                                     |
| Product UX                  | [UX design](UX-DESIGN.md)                                         | Tokens, pages, states, responsive behavior and accessibility       |
| Verification                | [Testing](TESTING.md)                                             | Existing commands, Phase 2 tests and synthetic evaluations         |
| Runtime and assessment      | [Deployment](DEPLOYMENT.md) · [Delivery](DELIVERY.md)             | Local setup, CI, hosted dependencies and submission plan           |
| Delivery backlog            | [Backlog](BACKLOG.md)                                             | Vertical slices, dependencies and gates through Phase 2            |
| Skills and evidence         | [Skills](SKILLS.md) · [AI development log](AI-DEVELOPMENT-LOG.md) | Applied guidance, decisions and observed checks                    |

[Decisions](../DECISIONS.md) tracks architecture choices. [Tasks](../TASKS.md) records completion and blockers.
