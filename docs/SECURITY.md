# Security

## Phase 0 controls

- The production smoke page is static and takes no workflow input. Local browser checks bind the server to loopback.
- Use the npm lockfile for repeatable installs. CI uses pinned action revisions, a read-only repository token, and a checkout that avoids persisting credentials.
- `.env.example` contains an optional setting and no secrets. Git ignores local environment files, common key files, private input folders, browser auth artifacts, and generated test output. Review staged content before creating a checkpoint.
- The build and verification require no provisioning or service credentials.

## Review as capabilities are approved

Record the trust boundary for sources, model calls, persistence, and user actions. For each new capability, document input validation, identity and authorization, secret placement, leakage risks in logs and browser bundles, and failure behavior. Keep model-generated content under human review where the approved workflow calls for a draft. Automatic outreach is prohibited. [Privacy](PRIVACY.md) · [AI processing](AI-PROCESSING.md)
