# Deployment

## Local production

```sh
export NEXT_TELEMETRY_DISABLED=1
npm ci
npm run build
npm run start -- --hostname 127.0.0.1
```

The local build uses the Webpack bundled with Next.js and requires zero service credentials. The environment template lists the optional tooling setting and should gain provider entries only when those integrations are approved.

## Continuous integration

`.github/workflows/ci.yml` defines a GitHub Actions run for pull requests and pushes to `main`. It installs the lockfile, checks types, lint and format, runs unit tests, builds the app, installs Chromium, and runs the browser smoke tests. Hosted execution requires an authorized GitHub repository with Actions enabled.

## Delivery environment

Hosting, preview access, deployment region, secret storage, and external service provisioning are open. Confirm the submission format and authorized provider first. [Requirements Q-07](REQUIREMENTS.md)
