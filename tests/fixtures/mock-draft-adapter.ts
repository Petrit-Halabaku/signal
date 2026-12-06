import { vi } from "vitest";
import {
  draftPromptVersion,
  fixtureDraftIdentity,
  type DraftAdapter,
  type DraftContext,
} from "../../src/domain/draft";

// Test-only stand-in for a future model adapter. It runs no inference, loads
// no model and opens no connection. Its results are mocks, never AI output,
// and the database refuses to record its identity.
export const mockModelIdentity = {
  engine: "model",
  modelId: "test-mock-model",
  promptVersion: draftPromptVersion,
} as const;

export function mockModelAdapter(
  propose: (context: DraftContext, signal: AbortSignal) => unknown,
) {
  return {
    identity: mockModelIdentity,
    propose: vi.fn(propose),
  } satisfies DraftAdapter;
}

// Gives a stub output function the fixture identity, to test the fixture
// path's own validation. The real fixture adapter is `draftFixture`.
export function fixtureIdentityAdapter(
  propose: (context: DraftContext, signal: AbortSignal) => unknown,
) {
  return {
    identity: fixtureDraftIdentity,
    propose: vi.fn(propose),
  } satisfies DraftAdapter;
}

export const mockedDraft = (text: string, evidenceQuotes: string[]) => ({
  status: "draft",
  text,
  evidenceQuotes,
  abstainReason: null,
});
