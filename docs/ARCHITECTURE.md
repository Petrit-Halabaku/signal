# Architecture

## Phase 0

The root request enters through `src/app/page.tsx`. The root layout supplies language and document metadata, imports Tailwind, and applies the shared theme from `src/styles/tokens.css`. The page renders as a static route. A local production server supplies the same built route to the browser smoke tests.

| Location             | Responsibility                                                                   |
| -------------------- | -------------------------------------------------------------------------------- |
| `src/app/`           | Next.js route, root layout, document metadata, and global stylesheet entry point |
| `src/styles/`        | Brand primitives and shared semantic theme values                                |
| `tests/unit/`        | Deterministic checks, starting with theme contrast                               |
| `tests/e2e/`         | Browser checks against the built application                                     |
| `.github/workflows/` | Continuous integration                                                           |
| `docs/`              | Requirements evidence and engineering context                                    |

The scaffold runs as one application with zero runtime integrations. It has no persisted domain state.

## Boundaries for later design

- Add a domain module once an approved workflow has rules that can be described and tested independently. Keep vendor data formats at integration boundaries.
- Validate untrusted inputs at the server entry point. Keep credentials and any future persistence and AI clients in server-side modules.
- Add new routes and services when an approved use case needs them. Record consequential changes in [decisions](../DECISIONS.md).

[Current requirements and unresolved questions](REQUIREMENTS.md)
