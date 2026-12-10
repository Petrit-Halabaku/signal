# System architecture

## Verified foundation

Phase 0 is one Next.js 16.5.0 App Router app with React 19.3.1, strict TypeScript, Tailwind CSS 4, Node.js 22 and npm. It renders a static smoke page through `src/app/page.tsx` and uses tokens from `src/styles/tokens.css`. The lockfile, ESLint, Prettier, Vitest, Playwright and GitHub Actions already exist. The app builds with Webpack and has zero runtime integrations. [Foundation verification](AI-DEVELOPMENT-LOG.md) · [Decisions D-05–D-09](../DECISIONS.md)

## Proposed Phase 2 shape

```mermaid
flowchart LR
    A[Operator browser] --> B[Next.js pages and actions]
    B --> C[Application workflows]
    C --> D[Domain policy and transitions]
    C --> E[Source provider]
    C --> F[Inference adapter]
    C --> G[Persistence adapter]
    B --> H[Session verification]
    H --> I[Supabase Auth]
    G --> J[(PostgreSQL)]
    C --> K[Structured events]
```

| Module                                            | Responsibilities and dependency direction                                                                                                                                                       |
| ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app/`                                        | Server-rendered pages with small client forms and status controls. Server actions validate input after session verification and delegate to workflows. Server components call queries directly. |
| `src/features/discovery/`, `src/features/review/` | Application modules coordinate policy, bounded external calls and commits. Take the verified actor, validated input, adapters and clock. Map failures to typed errors.                          |
| `src/domain/`                                     | Pure query normalization, provider-independent types, eligibility and transitions. Imports stay independent of React, SDKs, persistence and environment.                                        |
| `src/server/providers/`                           | Read-only adapters, allowlisted endpoint configuration, field mapping and error translation. Start with local fixtures.                                                                         |
| `src/server/ai/`                                  | Server-only inference interface. Deterministic and approved model adapters share input, output and error schemas.                                                                               |
| `src/server/persistence/`, `src/server/auth/`     | Cookie-aware session verification and owned reads. Server-only writes through transactional PostgreSQL functions. Return domain DTOs.                                                           |
| `src/server/observability/`                       | Request and run IDs, safe reason codes, duration, counts and usage. Emits structured stdout and persists workflow audit events.                                                                 |

Page reads and action writes depend on application modules. Application workflows use domain policy and the adapter interfaces they consume. Server entry points choose concrete adapters. Vendor schemas, cursors and errors stay in adapters. Use plain functions and data structures. [Domain model](DOMAIN.md) · [Contracts](API.md)

## Read-only provider interface

```ts
type SearchProvider = {
  key: ProviderKey;
  searchPage(
    input: { query: Query; cursor?: string; limit: number; deadlineAt: number },
    signal: AbortSignal,
  ): Promise<ProviderPage>;
};

type ProviderPage = {
  records: SourceRecord[];
  nextCursor?: string;
};

type SourceRecord = {
  externalId: string;
  sourceUrl: string | null;
  text: string;
  postedAt: string | null;
  language: string | null;
  tags: string[];
};
```

Trusted config enables providers. `ProviderKey` is `synthetic` until a live integration is authorized. The eventual Bluesky adapter maps the stable post URI to `externalId`. Live source URLs require the adapter's allowlisted HTTPS origin and valid path. Synthetic records have null URLs and labeled fixture IDs. Adapters validate payloads and normalize safe fields. MVP results contain one post per record. Thread retrieval may be added as a separate approved adapter operation with a budget. Same-post results deduplicate by provider identity. Links are display-only, and the adapter has no profile enrichment or publishing methods.

Provider errors are `disabled`, `authorization`, `rate_limited`, `timeout`, `upstream` or `invalid_payload`. Translate upstream errors and retry durations into safe domain outcomes. A failed later page can yield partial results from earlier valid pages. [Platform gates](PLATFORM-RESEARCH.md) · [Discovery states](DOMAIN.md#discovery-run)

## Execution and alternatives

- **Request-bound discovery.** Reserve the run, perform bounded provider reads, then commit validated records, memberships and terminal status together. A dead process leaves a bounded lease. The same operation key cannot start a second provider run. A durable job system makes sense for scheduled searches or work exceeding the request budget. Synchronous calls keep the initial path inspectable.
- **Explicit AI calls.** Screen every record locally. The operator requests model assessment or draft generation for one conversation. Inference starts after an atomic reservation and ends within an abortable deadline. A gateway would add routing, billing and data handling agreements. Use one configured adapter when approved. [AI processing](AI-PROCESSING.md)
- **Local Postgres and Auth.** Supabase supplies auth, owner reads and transactions for run and review consistency. SQLite could simplify local setup with a different session and hosting design. An in-memory store is useful as a test double. Use one product persistence path. [Database](DATABASE.md)
- **UI and routes.** Reuse Tailwind and tokens. Consider shadcn/ui for a concrete primitive when needed. Server actions serve forms in the app. A separate public API and client would add another auth and versioning surface. Adopt Zod when action and model DTOs land. [UX design](UX-DESIGN.md)
- **Delivery.** GitHub Actions runs the foundation checks. The local production build is the baseline. A hosted deployment of `main` exists (D-48); its operating steps are kept outside the repository. Scheduled jobs, microservices, agent tools, embeddings and a vector store have no MVP dependency. [Deployment](DEPLOYMENT.md)

## Operational limits

These proposed defaults are testable config values. Model controls are specified with the inference design.

| Limit                | Default and behavior                                                                                                                                                                                                                |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Query                | 2–160 Unicode code points after trimming, up to five whitespace-separated words or hashtag tokens. Reject controls, unsupported operators and invalid hashtag tokens.                                                               |
| Discovery throughput | One active run per operator, up to five starts per minute and 30 per UTC day. Replays consume no extra attempt. Use the database clock and return `RATE_LIMITED` with a retry delay.                                                |
| Provider paging      | At most two pages and 20 accepted distinct results. A four-second request timeout, 12-second whole discovery budget and at most one transient retry across the run.                                                                 |
| Source context       | Store at most 4,000 code points per retained post. Mark over-limit, unsupported language or unsafe input view-only. Preserve enough context to support any eligibility decision.                                                    |
| Run lease            | 30 seconds from reservation. An expired worker cannot commit results. An intentional retry creates a new run and leaves the previous outcome readable.                                                                              |
| Logging              | Emit request and run IDs, provider key, safe status and error codes, result, duplicate and invalid-input counts, duration, AI attempts and usage, draft transitions. Omit text, handles, URLs, queries, raw exceptions and secrets. |

See [security](SECURITY.md) for trust boundaries and [testing](TESTING.md) for failure detection.
