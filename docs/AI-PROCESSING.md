# AI processing

## Current state

The smoke page renders static text. AI responsibilities and provider access are unresolved. The AI SDK is a proposed tool under [P-03](../DECISIONS.md).

## Evidence needed before implementation

- Identify the processing steps the assignment actually requires, their inputs and outputs, and the expected review experience.
- Check whether the provider can receive the approved data and document account access, retention, cost, and evaluation criteria.
- If a model is approved, treat source content and model output as untrusted data. Validate outputs against a typed schema, preserve relevant provenance, and keep all external side effects under application control.
- Use labeled synthetic cases to test expected results, omitted evidence, unsafe content, and unavailable providers. Automatic outreach is prohibited.

[Requirements Q-06](REQUIREMENTS.md)
