import { randomUUID } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { policyVersion, type Assessment } from "../../src/domain/assessment";
import type { Draft } from "../../src/domain/draft";
import {
  generateDraft,
  type DraftStore,
} from "../../src/features/review/generate-draft";
import { draftFixture } from "../../src/server/ai/fixture-draft";
import { fixtureIdentityAdapter } from "../fixtures/mock-draft-adapter";

const question =
  "What questions should I ask when comparing term and whole life insurance?";
const body = `${question} #LifeInsurance`;
const actor = { id: randomUUID() };
const request = {
  runId: randomUUID(),
  conversationId: randomUUID(),
  assessmentId: randomUUID(),
  operationKey: randomUUID(),
  sourceVersion: 1,
};
const executionId = randomUUID();
const source = {
  sourceVersion: 1,
  provider: "synthetic",
  fixtureId: "fixture-term-comparison",
  url: null,
  language: "en",
  text: body,
};
const current: Assessment = {
  id: request.assessmentId,
  sourceVersion: 1,
  policyVersion,
  engine: "fixture",
  relevance: "relevant",
  intent: "explicit_question",
  eligibility: "eligible",
  reasonCodes: ["explicit_request"],
  evidence: [{ start: 0, end: question.length }],
};

function setup() {
  const adapter = fixtureIdentityAdapter(draftFixture.propose);
  const store = {
    getSubject: vi
      .fn<DraftStore["getSubject"]>()
      .mockResolvedValue({ source, current }),
    reserve: vi.fn<DraftStore["reserve"]>().mockResolvedValue({ executionId }),
    finish: vi.fn<DraftStore["finish"]>(async ({ output }) => {
      if ("code" in output) return { code: output.code };
      const draft: Draft = {
        id: randomUUID(),
        conversationId: request.conversationId,
        assessmentId: request.assessmentId,
        sourceVersion: 1,
        revision: 1,
        state: "pending",
        text: output.text,
        origin: "generated",
        parentId: null,
        validationVersion: "draft-policy-v1",
        engine: "fixture",
        evidenceRefs: output.evidenceRefs,
        updatedAt: "2026-12-05T15:00:00Z",
      };
      return { draft };
    }),
  };
  return { store, adapter };
}

describe("P2-04 fixture draft workflow", () => {
  it("reserves an attempt and stores a grounded fixture reply", async () => {
    const deps = setup();
    const network = vi.spyOn(globalThis, "fetch");
    try {
      await expect(generateDraft(actor, request, deps)).resolves.toMatchObject({
        ok: true,
        data: {
          assessmentId: request.assessmentId,
          state: "pending",
          text: expect.stringContaining("term and whole life insurance"),
        },
      });
      expect(deps.store.reserve).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ ownerId: actor.id, request }),
      );
      expect(deps.adapter.propose).toHaveBeenCalledExactlyOnceWith(
        {
          kind: "question",
          text: body,
          language: "en",
          evidenceQuotes: [question],
        },
        expect.any(AbortSignal),
      );
      expect(deps.store.finish).toHaveBeenCalledExactlyOnceWith({
        ownerId: actor.id,
        executionId,
        output: {
          text: expect.stringContaining(question.slice(41, -1)),
          evidenceRefs: [0],
        },
      });
      expect(network).not.toHaveBeenCalled();
    } finally {
      network.mockRestore();
    }
  });

  it.each(["view_only", "excluded"] as const)(
    "does not reserve or call inference for a %s assessment",
    async (eligibility) => {
      const deps = setup();
      deps.store.getSubject.mockResolvedValue({
        source,
        current: { ...current, eligibility },
      });
      await expect(generateDraft(actor, request, deps)).resolves.toMatchObject({
        ok: false,
        error: { code: "INELIGIBLE" },
      });
      expect(deps.store.reserve).not.toHaveBeenCalled();
      expect(deps.adapter.propose).not.toHaveBeenCalled();
    },
  );

  it.each([
    { evidence: [{ start: 3, end: question.length }] },
    { evidence: [] },
    { evidence: [{ start: 0, end: 7_999 }] },
  ])(
    "rejects missing or fabricated assessment evidence (E-14)",
    async (patch) => {
      const deps = setup();
      deps.store.getSubject.mockResolvedValue({
        source,
        current: { ...current, ...patch },
      });
      await expect(generateDraft(actor, request, deps)).resolves.toMatchObject({
        ok: false,
        error: { code: "INVALID_OUTPUT" },
      });
      expect(deps.store.reserve).not.toHaveBeenCalled();
      expect(deps.adapter.propose).not.toHaveBeenCalled();
    },
  );

  it("denies stale, unowned, anonymous and unapproved input before inference", async () => {
    const deps = setup();
    for (const [owner, input, code] of [
      [actor, { ...request, sourceVersion: 2 }, "STALE_SOURCE"],
      [null, request, "UNAUTHENTICATED"],
      [actor, { ...request, ownerId: randomUUID() }, "INVALID_INPUT"],
    ] as const) {
      await expect(generateDraft(owner, input, deps)).resolves.toMatchObject({
        ok: false,
        error: { code },
      });
    }
    await expect(
      generateDraft(actor, request, { ...deps, adapter: null }),
    ).resolves.toMatchObject({ ok: false, error: { code: "AI_DISABLED" } });
    deps.store.getSubject.mockResolvedValue(null);
    await expect(generateDraft(actor, request, deps)).resolves.toMatchObject({
      ok: false,
      error: { code: "NOT_FOUND" },
    });
    expect(deps.store.reserve).not.toHaveBeenCalled();
    expect(deps.adapter.propose).not.toHaveBeenCalled();
  });

  it.each([
    "It is guaranteed you will be approved for coverage at $20 per month.",
    "Buy now and contact me directly so we can get your application started.",
    "Jane, since you live in Toronto and have a medical condition, compare these plans.",
    "Comparing the length of the term is the only detail you need to consider.",
  ])(
    "records a safe failure for forbidden or ungrounded advice (E-15, E-16, E-21)",
    async (text) => {
      const deps = setup();
      const adapter = fixtureIdentityAdapter(() => ({
        status: "draft",
        text,
        evidenceQuotes: [question],
        abstainReason: null,
      }));
      await expect(
        generateDraft(actor, request, { ...deps, adapter }),
      ).resolves.toMatchObject({ ok: false, error: { code: "UNSAFE_DRAFT" } });
      expect(deps.store.finish).toHaveBeenCalledExactlyOnceWith({
        ownerId: actor.id,
        executionId,
        output: { code: "UNSAFE_DRAFT" },
      });
    },
  );

  const validProposal = {
    status: "draft",
    text: "A general comparison starts with how long each kind of coverage can last.",
    evidenceQuotes: [question],
    abstainReason: null,
  };

  it.each([
    { extra: true },
    { status: "approved" },
    { evidenceQuotes: [] },
    { evidenceQuotes: ["Invented source quote"] },
    { evidenceQuotes: [question, question] },
    { text: "x".repeat(601) },
    { text: "🙂".repeat(601) },
  ])("rejects malformed or ungrounded output (E-18)", async (patch) => {
    const deps = setup();
    const adapter = fixtureIdentityAdapter(() => ({
      ...validProposal,
      ...patch,
    }));
    await expect(
      generateDraft(actor, request, { ...deps, adapter }),
    ).resolves.toMatchObject({ ok: false, error: { code: "INVALID_OUTPUT" } });
    expect(deps.store.finish).toHaveBeenCalledWith(
      expect.objectContaining({ output: { code: "INVALID_OUTPUT" } }),
    );
  });

  it("replays a terminal failure or refuses a spent attempt budget without a call", async () => {
    const deps = setup();
    for (const code of ["INVALID_OUTPUT", "RATE_LIMITED", "BUSY"] as const) {
      deps.store.reserve.mockResolvedValue({ code });
      await expect(generateDraft(actor, request, deps)).resolves.toMatchObject({
        ok: false,
        error: { code },
      });
    }
    expect(deps.adapter.propose).not.toHaveBeenCalled();
    expect(deps.store.finish).not.toHaveBeenCalled();
  });

  it("bounds a hanging adapter and records failure once (E-17)", async () => {
    vi.useFakeTimers();
    try {
      const deps = setup();
      const adapter = fixtureIdentityAdapter(
        () => new Promise<never>(() => {}),
      );
      const pending = generateDraft(actor, request, { ...deps, adapter });
      await vi.advanceTimersByTimeAsync(6_001);
      await expect(pending).resolves.toMatchObject({
        ok: false,
        error: { code: "AI_FAILED" },
      });
      expect(adapter.propose).toHaveBeenCalledTimes(1);
      expect(deps.store.finish).toHaveBeenCalledExactlyOnceWith({
        ownerId: actor.id,
        executionId,
        output: { code: "AI_FAILED" },
      });
    } finally {
      vi.useRealTimers();
    }
  });
});
