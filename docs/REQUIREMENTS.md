# Product requirements and source register

## Source register

| ID   | Source                                                    | Status                     | Evidence and next action                                                                                                                  |
| ---- | --------------------------------------------------------- | -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| S-01 | Owner's SIGNAL Phase 0 brief, December 4, 2026            | Available                  | The confirmed scope and constraints below preserve the relevant instructions for future sessions.                                         |
| S-02 | Original Amanet assignment brief and supporting materials | Missing from checked paths | Obtain the original files or an authorized link. Record the revision, deliverables, acceptance criteria, and any restrictions on sharing. |
| S-03 | Supplied design prototype and product specification       | Missing from checked paths | Obtain the authorized prototype or export. Record its version and review its flows and states with the specification.                     |

The local check covered SIGNAL, the personal projects directory, Documents including the Codex workspaces, Downloads, and Desktop. The assessment candidate found in another project described a retail promotion workflow. Source status reflects this search scope.

## Confirmed from the Phase 0 brief

| ID   | Requirement                                                                                                                                                                                                               |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R-01 | Establish SIGNAL as the project for the Amanet Social Listening Outreach Agent assessment and stop Phase 0 at the engineering foundation.                                                                                 |
| R-02 | Deliver a verified Next.js and TypeScript scaffold with Tailwind, a semantic light and dark theme, linting, formatting, unit tests, browser test infrastructure, an environment template, Git ignore rules, and basic CI. |
| R-03 | Preserve the Git history and the project instructions, evidence, and handoff needed by Codex and authorized Claude sessions. Keep the implementation developer-readable for a live walkthrough.                           |
| R-04 | Use the supplied palette. Review the prototype and product specification before finalizing application layouts.                                                                                                           |
| R-05 | Prohibit automatic outreach, unauthorized data collection, scraping that violates platform terms, and outreach that exploits sensitive personal circumstances. Verify permission before commercial API integration.       |
| R-06 | Keep secrets out of Git, label synthetic demonstration data, report actual verification results, and obtain authorization before paid provisioning.                                                                       |
| R-07 | Work toward the internal December 9, 2026 deadline. December 10–11 is the grace period.                                                                                                                                   |

[Decisions](../DECISIONS.md) records approved Phase 0 decisions and later proposals.

## Assumptions

| ID   | Working assumption                                                                                 | Revisit when                                                                        |
| ---- | -------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| A-01 | Local execution is sufficient to verify Phase 0.                                                   | The official delivery instructions establish an environment or hosting requirement. |
| A-02 | The named project and the owner's safety limits are the available product context for scaffolding. | The assignment and prototype can be reviewed and reconciled.                        |

## Unresolved questions

| ID   | Question                                                                                                                             |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Q-01 | What exact deliverables, grading criteria, required technologies, and submission rules does Amanet specify?                          |
| Q-02 | Which user roles and workflows are required, and which prototype views and states are in scope?                                      |
| Q-03 | Which platforms, source types, and ingestion methods are permitted for the assessment and demo?                                      |
| Q-04 | Is outreach limited to analysis or drafting for human review, and which manual actions are expected within the stated safety limits? |
| Q-05 | What data must persist, who can access it, what retention rules apply, and is authentication required?                               |
| Q-06 | Which processing steps need AI, which providers and data transfers are authorized, and how will output quality be measured?          |
| Q-07 | Is a hosted preview required, who may access it, and what is the external submission deadline?                                       |

## External dependencies

| Dependency                                                  | Status                                                               |
| ----------------------------------------------------------- | -------------------------------------------------------------------- |
| Amanet assessment and prototype access                      | Required to confirm product scope and layout decisions               |
| Public npm registry and the Playwright browser distribution | Required to install tooling on a fresh machine unless already cached |
| Platform APIs, hosted database, AI inference, and hosting   | Conditional on the official scope and owner authorization            |
