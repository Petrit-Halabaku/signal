# Database design

## Current state

Phase 0 keeps the application stateless. Supabase/Postgres is a proposed option under [P-02](../DECISIONS.md), with the choice pending the persistence and access requirements.

## Design questions

- Which concepts, IDs, relationships, and invariants come from the confirmed workflow?
- Who owns each record, which actors can access it, and is workspace isolation required?
- What provenance, review history, retention, and deletion behavior must be supported?
- Which queries and volumes are relevant to the assessment and demo?

After approval, document the schema and query patterns, add versioned migrations, and verify the schema and access rules from a clean local database. If Supabase is chosen, document role and row-level security policies and exercise the roles with synthetic records. Obtain authorization before starting a hosted project. [Requirements Q-05](REQUIREMENTS.md)
