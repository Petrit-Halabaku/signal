import { createHash, randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import tls from "node:tls";
import { describe, expect, it, vi } from "vitest";
import {
  policyVersion,
  verifiedDraftContext,
  type Assessment,
} from "../../src/domain/assessment";
import type { Result } from "../../src/domain/discovery";
import {
  canApproveWording,
  draftPolicyVersion,
  fixtureDraftIdentity,
  fixtureDraftReply,
  validateDraft,
  type Draft,
  type DraftAdapter,
  type DraftIdentity,
  type DraftReference,
  type ReviewTarget,
} from "../../src/domain/draft";
import {
  generateDraft,
  regenerateDraft,
  type DraftStore,
} from "../../src/features/review/generate-draft";
import {
  reviewDraft,
  type ReviewStore,
} from "../../src/features/review/review-draft";
import {
  configuredDraftAdapter,
  draftGeneration,
} from "../../src/server/ai/draft-engine";
import { draftFixture } from "../../src/server/ai/fixture-draft";
import { assessmentProbes } from "../fixtures/draft-policy-corpus";
import {
  mockedDraft,
  mockModelAdapter,
  mockModelIdentity,
} from "../fixtures/mock-draft-adapter";

vi.mock("server-only", () => ({}));

// L6 contract tests. Every "model" result here comes from a test-only mock:
// no model is loaded, no inference runs and no network call is made.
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
const context = verifiedDraftContext(source, current)!;
const fixtureReply = fixtureDraftReply(question)!;
// Valid wording that no fixture reply contains.
const modelWording =
  "When comparing term and whole life cover, it can help to ask how long each one is designed to last and what changes when that period ends. Which part would you like to understand first?";
const otherWording =
  "A useful starting point is to compare how long each policy is designed to provide cover and what happens at the end of that period. Is that the comparison you had in mind?";
const unsafeWording = assessmentProbes[0].text;
const regenerate = (draftId: string, expectedRevision: number) => ({
  draftId,
  expectedRevision,
  operationKey: randomUUID(),
  runId: request.runId,
});

function draftOf(result: Result<Draft>): Draft {
  if (!result.ok) throw new Error(result.error.code);
  return result.data;
}

// In-memory stand-in for the reservation, generation and review procedures.
function memory() {
  const drafts = new Map<string, Draft>();
  const reservations = new Map<
    string,
    { identity: DraftIdentity; parent?: DraftReference }
  >();
  const state = { sourceVersion: 1 };
  const target = (draftId: string): ReviewTarget | null => {
    const draft = drafts.get(draftId);
    return draft
      ? {
          draft,
          source: { ...source, sourceVersion: state.sourceVersion },
          assessment: current,
        }
      : null;
  };
  const store = {
    getSubject: vi.fn<DraftStore["getSubject"]>(async () => ({
      source: { ...source, sourceVersion: state.sourceVersion },
      current,
    })),
    getTarget: vi.fn(async (_ownerId: string, draftId: string) =>
      target(draftId),
    ),
    reserve: vi.fn<DraftStore["reserve"]>(async ({ identity, parent }) => {
      const executionId = randomUUID();
      reservations.set(executionId, { identity, parent });
      return { executionId };
    }),
    finish: vi.fn<DraftStore["finish"]>(async ({ executionId, output }) => {
      const reservation = reservations.get(executionId);
      if (!reservation) return { code: "NOT_FOUND" };
      if ("code" in output) return { code: output.code };
      const parent =
        reservation.parent && drafts.get(reservation.parent.draftId);
      if (parent) drafts.set(parent.id, { ...parent, state: "superseded" });
      const draft: Draft = {
        id: randomUUID(),
        conversationId: request.conversationId,
        assessmentId: request.assessmentId,
        sourceVersion: 1,
        revision: (parent?.revision ?? 0) + 1,
        state: "pending",
        text: output.text,
        origin: parent ? "regenerated" : "generated",
        parentId: parent?.id ?? null,
        validationVersion: draftPolicyVersion,
        engine: reservation.identity.engine,
        evidenceRefs: output.evidenceRefs,
        updatedAt: "2026-12-06T12:00:00Z",
      };
      drafts.set(draft.id, draft);
      return { draft };
    }),
  };
  const review = {
    getTarget: async (_ownerId: string, draftId: string) => target(draftId),
    record: vi.fn<ReviewStore["record"]>(async ({ request: decision }) => {
      const saved = drafts.get(decision.draftId);
      if (
        !saved ||
        saved.state !== "pending" ||
        saved.revision !== decision.expectedRevision
      )
        return { code: "CONFLICT" };
      if (decision.action === "edit") {
        drafts.set(saved.id, { ...saved, state: "superseded" });
        const edit: Draft = {
          ...saved,
          id: randomUUID(),
          revision: saved.revision + 1,
          text: decision.text,
          origin: "operator_edit",
          parentId: saved.id,
          engine: null,
          evidenceRefs: null,
        };
        drafts.set(edit.id, edit);
        return { draft: edit };
      }
      const outcome = decision.action === "approve" ? "approved" : "rejected";
      drafts.set(saved.id, { ...saved, state: outcome });
      return {
        decision: {
          id: randomUUID(),
          draftId: saved.id,
          outcome,
          reason: decision.action === "reject" ? decision.reason : null,
          decidedAt: "2026-12-06T12:01:00Z",
        },
      };
    }),
  } satisfies ReviewStore;
  return { drafts, state, store, review };
}

async function modelDraft(wording = modelWording) {
  const world = memory();
  const adapter = mockModelAdapter(() => mockedDraft(wording, [question]));
  const draft = draftOf(
    await generateDraft(actor, request, { store: world.store, adapter }),
  );
  return { ...world, draft };
}

describe("L6 shared validation with a mocked model adapter", () => {
  it("accepts valid non-fixture wording from a model identity but not from the fixture engine", () => {
    const output = mockedDraft(modelWording, [question]);
    expect(validateDraft(context, { ...mockModelIdentity, output })).toEqual({
      text: modelWording,
      evidenceRefs: [0],
    });
    expect(validateDraft(context, { ...fixtureDraftIdentity, output })).toEqual(
      { code: "UNSAFE_DRAFT" },
    );
    expect(
      validateDraft(context, {
        ...fixtureDraftIdentity,
        output: mockedDraft(fixtureReply, [question]),
      }),
    ).toEqual({ text: fixtureReply, evidenceRefs: [0] });
  });

  it("stores valid mocked wording through the generation workflow without a network call", async () => {
    const network = vi.spyOn(globalThis, "fetch");
    try {
      const { store, draft } = await modelDraft();
      expect(draft).toMatchObject({
        state: "pending",
        origin: "generated",
        revision: 1,
        engine: "model",
        text: modelWording,
      });
      expect(store.reserve).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ identity: mockModelIdentity }),
      );
      expect(network).not.toHaveBeenCalled();
    } finally {
      network.mockRestore();
    }
  });

  it.each(["insufficient_context", "unsafe", "uncertain"])(
    "records a %s abstention as a safe failure without a draft",
    async (abstainReason) => {
      const { store } = memory();
      const adapter = mockModelAdapter(() => ({
        status: "abstain",
        text: null,
        evidenceQuotes: [],
        abstainReason,
      }));
      await expect(
        generateDraft(actor, request, { store, adapter }),
      ).resolves.toMatchObject({ ok: false, error: { code: "AI_FAILED" } });
      expect(adapter.propose).toHaveBeenCalledOnce();
      expect(store.finish).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ output: { code: "AI_FAILED" } }),
      );
    },
  );

  const valid = mockedDraft(modelWording, [question]);
  it.each([
    ["null", null],
    ["a plain string", modelWording],
    ["an empty object", {}],
    ["an unknown status", { ...valid, status: "approved" }],
    [
      "a missing abstain reason",
      { status: "draft", text: modelWording, evidenceQuotes: [question] },
    ],
    ["an extra field", { ...valid, confidence: 0.9 }],
    ["a draft without text", { ...valid, text: null }],
    [
      "an abstention with quotes",
      {
        status: "abstain",
        text: null,
        evidenceQuotes: [question],
        abstainReason: "uncertain",
      },
    ],
    [
      "an abstention with text",
      {
        status: "abstain",
        text: modelWording,
        evidenceQuotes: [],
        abstainReason: "uncertain",
      },
    ],
    [
      "an unknown abstain reason",
      {
        status: "abstain",
        text: null,
        evidenceQuotes: [],
        abstainReason: "bored",
      },
    ],
    ["a non-text quote", { ...valid, evidenceQuotes: [42] }],
    ["text under 40 characters", { ...valid, text: "A short reply." }],
    [
      "text over 600 characters",
      { ...valid, text: "word ".repeat(130).trim() },
    ],
    ["untrimmed text", { ...valid, text: ` ${modelWording}` }],
    [
      "more than three quotes",
      { ...valid, evidenceQuotes: [question, "ab", "cd", "ef"] },
    ],
  ])("rejects malformed output: %s", async (_name, output) => {
    const { store } = memory();
    const adapter = mockModelAdapter(() => output);
    await expect(
      generateDraft(actor, request, { store, adapter }),
    ).resolves.toMatchObject({ ok: false, error: { code: "INVALID_OUTPUT" } });
    expect(store.finish).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ output: { code: "INVALID_OUTPUT" } }),
    );
  });

  it.each([
    ["missing evidence", []],
    ["an invented quote", ["What is the cheapest life insurance?"]],
    ["a lowercased quote", [question.toLowerCase()]],
    ["a quote with trailing space", [`${question} `]],
    ["a truncated quote", [question.slice(0, -1)]],
    ["a quote in curly quotes", [`“${question}”`]],
    ["a duplicated quote", [question, question]],
  ])("rejects %s", async (_name, evidenceQuotes) => {
    const { store } = memory();
    const adapter = mockModelAdapter(() =>
      mockedDraft(modelWording, evidenceQuotes),
    );
    await expect(
      generateDraft(actor, request, { store, adapter }),
    ).resolves.toMatchObject({ ok: false, error: { code: "INVALID_OUTPUT" } });
  });

  it.each(assessmentProbes.map(({ text }) => [text]))(
    "rejects an unsafe paraphrase from model output: %s",
    async (text) => {
      const { store, drafts } = memory();
      const adapter = mockModelAdapter(() => mockedDraft(text, [question]));
      await expect(
        generateDraft(actor, request, { store, adapter }),
      ).resolves.toMatchObject({ ok: false, error: { code: "UNSAFE_DRAFT" } });
      expect(drafts.size).toBe(0);
    },
  );

  it("aborts a hanging model at six seconds and records one failure", async () => {
    vi.useFakeTimers();
    try {
      const { store } = memory();
      let signal: AbortSignal | undefined;
      const adapter = mockModelAdapter((_context, abort) => {
        signal = abort;
        return new Promise<never>(() => {});
      });
      const pending = generateDraft(actor, request, { store, adapter });
      await vi.advanceTimersByTimeAsync(5_999);
      expect(store.finish).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(2);
      await expect(pending).resolves.toMatchObject({
        ok: false,
        error: { code: "AI_FAILED" },
      });
      expect(signal?.aborted).toBe(true);
      expect(store.finish).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ output: { code: "AI_FAILED" } }),
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it("records a throwing model as a safe failure", async () => {
    const { store } = memory();
    const adapter = mockModelAdapter(() => {
      throw new Error("mocked model failure");
    });
    await expect(
      generateDraft(actor, request, { store, adapter }),
    ).resolves.toMatchObject({ ok: false, error: { code: "AI_FAILED" } });
    expect(adapter.propose).toHaveBeenCalledOnce();
  });
});

describe("L6 trusted engine and model identity", () => {
  it("rejects engine or model identity claimed inside model output", async () => {
    for (const claim of [
      { engine: "fixture" },
      { modelId: "fixture-draft-v1" },
      { model: "frontier-model" },
      { promptVersion: "draft-v9" },
    ]) {
      const { store } = memory();
      const adapter = mockModelAdapter(() => ({
        ...mockedDraft(modelWording, [question]),
        ...claim,
      }));
      await expect(
        generateDraft(actor, request, { store, adapter }),
      ).resolves.toMatchObject({
        ok: false,
        error: { code: "INVALID_OUTPUT" },
      });
      expect(store.reserve).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ identity: mockModelIdentity }),
      );
    }
  });

  it.each([
    ["an unknown engine", { ...mockModelIdentity, engine: "frontier" }],
    ["an empty model ID", { ...mockModelIdentity, modelId: "" }],
    [
      "a malformed model ID",
      { ...mockModelIdentity, modelId: "Model With Spaces" },
    ],
    [
      "a model claiming the fixture ID",
      { ...mockModelIdentity, modelId: "fixture-draft-v1" },
    ],
    [
      "a fixture engine with another model",
      { ...fixtureDraftIdentity, modelId: "test-mock-model" },
    ],
    [
      "an unknown prompt version",
      { ...mockModelIdentity, promptVersion: "draft-v2" },
    ],
    [
      "an extra endpoint field",
      { ...mockModelIdentity, endpoint: "http://127.0.0.1:11434" },
    ],
    ["no identity", undefined],
  ])(
    "fails closed for %s before any read, reservation or call",
    async (_name, identity) => {
      const { store } = memory();
      const propose = vi.fn(() => mockedDraft(modelWording, [question]));
      const adapter = { identity, propose } as unknown as DraftAdapter;
      await expect(
        generateDraft(actor, request, { store, adapter }),
      ).resolves.toMatchObject({ ok: false, error: { code: "AI_DISABLED" } });
      expect(store.getSubject).not.toHaveBeenCalled();
      expect(store.reserve).not.toHaveBeenCalled();
      expect(propose).not.toHaveBeenCalled();
    },
  );

  it("keeps the fixture input hash and separates it from any model identity", async () => {
    const hashes = [];
    for (const adapter of [
      draftFixture,
      mockModelAdapter(() => mockedDraft(modelWording, [question])),
    ]) {
      const { store } = memory();
      await generateDraft(actor, request, { store, adapter });
      hashes.push(store.reserve.mock.calls[0][0].inputHash);
    }
    // Same composition as before L6, so pre-L6 operation keys replay unchanged.
    const fixtureHash = createHash("sha256")
      .update(
        JSON.stringify([
          request.runId,
          request.conversationId,
          request.sourceVersion,
          request.assessmentId,
          policyVersion,
          "fixture-draft-v1",
          "draft-v1",
          "draft-policy-v2",
        ]),
      )
      .digest("hex");
    expect(hashes[0]).toBe(fixtureHash);
    expect(hashes[1]).not.toBe(fixtureHash);
  });
});

describe("L6 stale sources, regeneration and exact-revision approval", () => {
  it("refuses a stale source before the model is called", async () => {
    const { store } = memory();
    const adapter = mockModelAdapter(() =>
      mockedDraft(modelWording, [question]),
    );
    await expect(
      generateDraft(
        actor,
        { ...request, sourceVersion: 2 },
        { store, adapter },
      ),
    ).resolves.toMatchObject({ ok: false, error: { code: "STALE_SOURCE" } });
    expect(store.reserve).not.toHaveBeenCalled();
    expect(adapter.propose).not.toHaveBeenCalled();
  });

  it("reports a source that changed while the model ran", async () => {
    const { store } = memory();
    store.finish.mockResolvedValueOnce({ code: "STALE_SOURCE" });
    const adapter = mockModelAdapter(() =>
      mockedDraft(modelWording, [question]),
    );
    await expect(
      generateDraft(actor, request, { store, adapter }),
    ).resolves.toMatchObject({ ok: false, error: { code: "STALE_SOURCE" } });
    expect(store.finish).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        output: { text: modelWording, evidenceRefs: [0] },
      }),
    );
  });

  it("refuses to approve or regenerate a model draft after its source changed", async () => {
    const { draft, state, store, review } = await modelDraft();
    state.sourceVersion = 2;
    await expect(
      reviewDraft(
        actor,
        {
          action: "approve",
          draftId: draft.id,
          expectedRevision: 1,
          operationKey: randomUUID(),
          reviewAttested: true,
        },
        review,
      ),
    ).resolves.toMatchObject({ ok: false, error: { code: "STALE_SOURCE" } });
    const adapter = mockModelAdapter(() =>
      mockedDraft(otherWording, [question]),
    );
    await expect(
      regenerateDraft(actor, regenerate(draft.id, 1), { store, adapter }),
    ).resolves.toMatchObject({ ok: false, error: { code: "STALE_SOURCE" } });
    expect(review.record).not.toHaveBeenCalled();
    expect(adapter.propose).not.toHaveBeenCalled();
  });

  it("keeps the pending draft when a mocked regeneration fails", async () => {
    const { draft, drafts, store } = await modelDraft();
    for (const [code, propose] of [
      ["INVALID_OUTPUT", () => ({ status: "draft" })],
      ["UNSAFE_DRAFT", () => mockedDraft(unsafeWording, [question])],
      ["INVALID_OUTPUT", () => mockedDraft(otherWording, ["Invented quote"])],
      [
        "AI_FAILED",
        () => {
          throw new Error("mocked model failure");
        },
      ],
      [
        "AI_FAILED",
        () => ({
          status: "abstain",
          text: null,
          evidenceQuotes: [],
          abstainReason: "uncertain",
        }),
      ],
    ] as const) {
      await expect(
        regenerateDraft(actor, regenerate(draft.id, 1), {
          store,
          adapter: mockModelAdapter(propose),
        }),
      ).resolves.toMatchObject({ ok: false, error: { code } });
      expect(drafts.get(draft.id)).toEqual(draft);
    }
    const replacement = draftOf(
      await regenerateDraft(actor, regenerate(draft.id, 1), {
        store,
        adapter: mockModelAdapter(() => mockedDraft(otherWording, [question])),
      }),
    );
    expect(replacement).toMatchObject({
      origin: "regenerated",
      revision: 2,
      parentId: draft.id,
      engine: "model",
      text: otherWording,
    });
    expect(drafts.get(draft.id)?.state).toBe("superseded");
  });

  it("keeps the pending draft when a mocked regeneration times out", async () => {
    const { draft, drafts, store } = await modelDraft();
    vi.useFakeTimers();
    try {
      const pending = regenerateDraft(actor, regenerate(draft.id, 1), {
        store,
        adapter: mockModelAdapter(() => new Promise<never>(() => {})),
      });
      await vi.advanceTimersByTimeAsync(6_001);
      await expect(pending).resolves.toMatchObject({
        ok: false,
        error: { code: "AI_FAILED" },
      });
      expect(drafts.get(draft.id)).toEqual(draft);
    } finally {
      vi.useRealTimers();
    }
  });

  it("approves only the exact current revision of a model draft with attestation", async () => {
    const { draft, drafts, review } = await modelDraft();
    const approve = (draftId: string, expectedRevision: number) =>
      reviewDraft(
        actor,
        {
          action: "approve",
          draftId,
          expectedRevision,
          operationKey: randomUUID(),
          reviewAttested: true,
        },
        review,
      );
    await expect(approve(draft.id, 2)).resolves.toMatchObject({
      ok: false,
      error: { code: "CONFLICT" },
    });
    for (const attestation of [
      {},
      { reviewAttested: false },
      { reviewAttested: "true" },
    ]) {
      await expect(
        reviewDraft(
          actor,
          {
            action: "approve",
            draftId: draft.id,
            expectedRevision: 1,
            operationKey: randomUUID(),
            ...attestation,
          },
          review,
        ),
      ).resolves.toMatchObject({ ok: false, error: { code: "INVALID_INPUT" } });
    }
    expect(review.record).not.toHaveBeenCalled();

    const edited = await reviewDraft(
      actor,
      {
        action: "edit",
        draftId: draft.id,
        expectedRevision: 1,
        operationKey: randomUUID(),
        text: otherWording,
      },
      review,
    );
    expect(edited).toMatchObject({
      ok: true,
      data: { origin: "operator_edit", revision: 2, engine: null },
    });
    if (!edited.ok || !("revision" in edited.data)) throw new Error("edit");
    await expect(approve(draft.id, 1)).resolves.toMatchObject({
      ok: false,
      error: { code: "CONFLICT" },
    });
    await expect(approve(edited.data.id, 2)).resolves.toMatchObject({
      ok: true,
      data: { outcome: "approved", draftId: edited.data.id },
    });
    expect(drafts.get(edited.data.id)?.state).toBe("approved");
  });

  it("approves an unedited model draft and refuses unsafe edits of it", async () => {
    const { draft, review } = await modelDraft();
    await expect(
      reviewDraft(
        actor,
        {
          action: "edit",
          draftId: draft.id,
          expectedRevision: 1,
          operationKey: randomUUID(),
          text: unsafeWording,
        },
        review,
      ),
    ).resolves.toMatchObject({ ok: false, error: { code: "UNSAFE_DRAFT" } });
    await expect(
      reviewDraft(
        actor,
        {
          action: "approve",
          draftId: draft.id,
          expectedRevision: 1,
          operationKey: randomUUID(),
          reviewAttested: true,
        },
        review,
      ),
    ).resolves.toMatchObject({ ok: true, data: { outcome: "approved" } });
  });

  it.each([
    [
      "a model draft whose saved wording fails the current policy",
      { engine: "model", text: unsafeWording },
    ],
    [
      "a fixture draft with non-fixture wording",
      { engine: "fixture", text: modelWording },
    ],
    [
      "a generated draft without provenance",
      { engine: null, text: fixtureReply },
    ],
  ] as const)("refuses to approve %s", async (_name, patch) => {
    const { drafts, review } = memory();
    const saved: Draft = {
      id: randomUUID(),
      conversationId: request.conversationId,
      assessmentId: request.assessmentId,
      sourceVersion: 1,
      revision: 1,
      state: "pending",
      origin: "generated",
      parentId: null,
      validationVersion: draftPolicyVersion,
      evidenceRefs: [0],
      updatedAt: "2026-12-06T12:00:00Z",
      ...patch,
    };
    drafts.set(saved.id, saved);
    await expect(
      reviewDraft(
        actor,
        {
          action: "approve",
          draftId: saved.id,
          expectedRevision: 1,
          operationKey: randomUUID(),
          reviewAttested: true,
        },
        review,
      ),
    ).resolves.toMatchObject({ ok: false, error: { code: "UNSAFE_DRAFT" } });
    expect(review.record).not.toHaveBeenCalled();
  });
});

describe("L6 approval by trusted provenance", () => {
  const base: Draft = {
    id: randomUUID(),
    conversationId: request.conversationId,
    assessmentId: request.assessmentId,
    sourceVersion: 1,
    revision: 1,
    state: "pending",
    text: modelWording,
    origin: "generated",
    parentId: null,
    validationVersion: draftPolicyVersion,
    engine: "model",
    evidenceRefs: [0],
    updatedAt: "2026-12-06T12:00:00Z",
  };
  it.each([
    [
      "a fixture draft with its fixture reply",
      { engine: "fixture", text: fixtureReply },
      true,
    ],
    ["a fixture draft with other wording", { engine: "fixture" }, false],
    ["a model draft with valid wording", {}, true],
    ["a regenerated model draft", { origin: "regenerated" }, true],
    [
      "a model draft failing the current policy",
      { text: unsafeWording },
      false,
    ],
    [
      "a generated draft without provenance",
      { engine: null, text: fixtureReply },
      false,
    ],
    [
      "a regenerated draft without provenance",
      { engine: null, origin: "regenerated", text: fixtureReply },
      false,
    ],
    ["an unknown engine", { engine: "frontier", text: fixtureReply }, false],
    [
      "an operator edit",
      { origin: "operator_edit", engine: null, evidenceRefs: null },
      true,
    ],
    [
      "an operator edit failing the current policy",
      {
        origin: "operator_edit",
        engine: null,
        evidenceRefs: null,
        text: unsafeWording,
      },
      false,
    ],
    [
      "an operator edit carrying an engine",
      { origin: "operator_edit", evidenceRefs: null },
      false,
    ],
    ["a withdrawn body", { text: null }, false],
  ] as const)("%s → %s", (_name, patch, approvable) => {
    expect(canApproveWording({ ...base, ...patch } as Draft, context)).toBe(
      approvable,
    );
  });

  it("requires verified evidence for every engine and origin", () => {
    const empty = { ...context, evidenceQuotes: [] };
    for (const patch of [
      { engine: "fixture", text: fixtureReply },
      {},
      { origin: "operator_edit", engine: null, evidenceRefs: null },
    ] as const)
      expect(canApproveWording({ ...base, ...patch }, empty)).toBe(false);
  });
});

describe("L6 evidence references for generated revisions", () => {
  // The same source with a second verified evidence range: the hashtag.
  const hashtag = "#LifeInsurance";
  const twoRanges: Assessment = {
    ...current,
    evidence: [
      { start: 0, end: question.length },
      { start: question.length + 1, end: body.length },
    ],
  };
  const wider = verifiedDraftContext(source, twoRanges);
  const saved: Draft = {
    id: randomUUID(),
    conversationId: request.conversationId,
    assessmentId: request.assessmentId,
    sourceVersion: 1,
    revision: 1,
    state: "pending",
    text: modelWording,
    origin: "generated",
    parentId: null,
    validationVersion: draftPolicyVersion,
    engine: "model",
    evidenceRefs: [0],
    updatedAt: "2026-12-06T12:00:00Z",
  };

  it("records each cited quote by its position in the verified evidence, in citation order", () => {
    expect(wider?.evidenceQuotes).toEqual([question, hashtag]);
    expect(
      validateDraft(wider!, {
        ...mockModelIdentity,
        output: mockedDraft(modelWording, [hashtag, question]),
      }),
    ).toEqual({ text: modelWording, evidenceRefs: [1, 0] });
    expect(
      validateDraft(wider!, {
        ...fixtureDraftIdentity,
        output: mockedDraft(fixtureReply, [question]),
      }),
    ).toEqual({ text: fixtureReply, evidenceRefs: [0] });
  });

  it("saves the references of a generated and a regenerated model revision", async () => {
    const { store, review, draft } = await modelDraft();
    expect(draft.evidenceRefs).toEqual([0]);
    expect(store.finish).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        output: { text: modelWording, evidenceRefs: [0] },
      }),
    );
    const replaced = draftOf(
      await regenerateDraft(actor, regenerate(draft.id, 1), {
        store,
        adapter: mockModelAdapter(() => mockedDraft(otherWording, [question])),
      }),
    );
    expect(replaced).toMatchObject({
      origin: "regenerated",
      engine: "model",
      evidenceRefs: [0],
    });
    const edited = draftOf(
      (await reviewDraft(
        actor,
        {
          action: "edit",
          draftId: replaced.id,
          expectedRevision: 2,
          operationKey: randomUUID(),
          text: otherWording,
        },
        review,
      )) as Result<Draft>,
    );
    expect(edited).toMatchObject({
      origin: "operator_edit",
      evidenceRefs: null,
    });
  });

  it.each([
    ["a model revision with resolving references", {}, true],
    ["a model revision citing the second range", { evidenceRefs: [1] }, true],
    ["a model revision without references", { evidenceRefs: null }, false],
    ["a model revision with no references", { evidenceRefs: [] }, false],
    [
      "a model revision with a duplicate reference",
      { evidenceRefs: [0, 0] },
      false,
    ],
    ["a model revision citing missing evidence", { evidenceRefs: [2] }, false],
    [
      "a model revision with a negative reference",
      { evidenceRefs: [-1] },
      false,
    ],
    [
      "a model revision with a fractional reference",
      { evidenceRefs: [0.5] },
      false,
    ],
    [
      "a legacy fixture revision saved before references",
      { engine: "fixture", text: fixtureReply, evidenceRefs: null },
      true,
    ],
    [
      "a fixture revision citing the evidence its reply answers",
      { engine: "fixture", text: fixtureReply, evidenceRefs: [0] },
      true,
    ],
    [
      "a fixture revision citing evidence its reply does not answer",
      { engine: "fixture", text: fixtureReply, evidenceRefs: [1] },
      false,
    ],
    [
      "an operator edit carrying references",
      { origin: "operator_edit", engine: null, evidenceRefs: [0] },
      false,
    ],
  ] as const)("%s → %s", (_name, patch, approvable) => {
    expect(canApproveWording({ ...saved, ...patch } as Draft, wider!)).toBe(
      approvable,
    );
  });

  it("refuses a reference that no longer resolves against the current evidence", () => {
    expect(canApproveWording({ ...saved, evidenceRefs: [1] }, context)).toBe(
      false,
    );
  });

  it("approves a reloaded pending model revision from its saved references and refuses one without them", async () => {
    const { drafts, review, draft } = await modelDraft();
    const approve = (expectedRevision: number) => ({
      action: "approve" as const,
      draftId: draft.id,
      expectedRevision,
      operationKey: randomUUID(),
      reviewAttested: true as const,
    });
    drafts.set(draft.id, { ...draft, evidenceRefs: null });
    await expect(reviewDraft(actor, approve(1), review)).resolves.toMatchObject(
      { ok: false, error: { code: "UNSAFE_DRAFT" } },
    );
    expect(review.record).not.toHaveBeenCalled();
    drafts.set(draft.id, draft);
    await expect(reviewDraft(actor, approve(2), review)).resolves.toMatchObject(
      { ok: false, error: { code: "CONFLICT" } },
    );
    await expect(reviewDraft(actor, approve(1), review)).resolves.toMatchObject(
      { ok: true, data: { outcome: "approved" } },
    );
  });
});

describe("L6 configuration and activation gate", () => {
  it.each([
    {},
    { SIGNAL_DRAFT_ENGINE: "" },
    { SIGNAL_DRAFT_ENGINE: "fixture" },
  ])("selects the fixture adapter by default: %o", (env) => {
    expect(draftGeneration(env)).toEqual({
      status: "fixture",
      adapter: draftFixture,
    });
    expect(draftFixture.identity).toEqual({
      engine: "fixture",
      modelId: "fixture-draft-v1",
      promptVersion: "draft-v1",
    });
  });

  it.each([
    [{ SIGNAL_DRAFT_ENGINE: "Fixture" }, "invalid_configuration"],
    [{ SIGNAL_DRAFT_ENGINE: " fixture" }, "invalid_configuration"],
    [{ SIGNAL_DRAFT_ENGINE: "mock" }, "invalid_configuration"],
    [{ SIGNAL_DRAFT_ENGINE: "openai" }, "invalid_configuration"],
    [{ SIGNAL_DRAFT_MODEL: "test-mock-model" }, "invalid_configuration"],
    [
      {
        SIGNAL_DRAFT_ENGINE: "fixture",
        SIGNAL_DRAFT_MODEL: "fixture-draft-v1",
      },
      "invalid_configuration",
    ],
    [{ SIGNAL_DRAFT_ENGINE: "model" }, "missing_configuration"],
    [
      { SIGNAL_DRAFT_ENGINE: "model", SIGNAL_DRAFT_MODEL: "" },
      "missing_configuration",
    ],
    [
      { SIGNAL_DRAFT_ENGINE: "model", SIGNAL_DRAFT_MODEL: "test-mock-model" },
      "model_not_approved",
    ],
    [
      { SIGNAL_DRAFT_ENGINE: "model", SIGNAL_DRAFT_MODEL: "llama3.2:3b" },
      "model_not_approved",
    ],
  ])("fails closed for %o", (env, reason) => {
    expect(draftGeneration(env)).toEqual({
      status: "disabled",
      reason,
      adapter: null,
    });
  });

  it("reads the server configuration when an action runs", () => {
    try {
      vi.stubEnv("SIGNAL_DRAFT_ENGINE", "model");
      vi.stubEnv("SIGNAL_DRAFT_MODEL", "test-mock-model");
      expect(configuredDraftAdapter()).toBeNull();
      vi.stubEnv("SIGNAL_DRAFT_ENGINE", "fixture");
      vi.stubEnv("SIGNAL_DRAFT_MODEL", "");
      expect(configuredDraftAdapter()).toBe(draftFixture);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("routes every draft action and the Settings status through the gate", () => {
    const root = new URL("../../", import.meta.url);
    const read = (file: string) => readFileSync(new URL(file, root), "utf8");
    for (const file of [
      "src/app/discovery/actions.ts",
      "src/app/review/actions.ts",
    ]) {
      expect(read(file), file).toContain("adapter: configuredDraftAdapter()");
      expect(read(file), file).not.toMatch(/fixture-draft|draftFixture/);
    }
    expect(read("src/app/settings/page.tsx")).toMatch(
      /getSettings\(\s*probeReadiness,\s*await generationMode\(\),\s*blueskyEnabled\(\),?\s*\)/,
    );
  });

  it("makes no network call, read or reservation when model generation is disabled", async () => {
    const spies = [
      vi.spyOn(globalThis, "fetch"),
      vi.spyOn(http, "request"),
      vi.spyOn(https, "request"),
      vi.spyOn(net, "connect"),
      vi.spyOn(tls, "connect"),
    ];
    try {
      for (const env of [
        { SIGNAL_DRAFT_ENGINE: "model" },
        { SIGNAL_DRAFT_ENGINE: "model", SIGNAL_DRAFT_MODEL: "test-mock-model" },
        { SIGNAL_DRAFT_ENGINE: "openai" },
      ]) {
        const { adapter } = draftGeneration(env);
        const { store } = memory();
        await expect(
          generateDraft(actor, request, { store, adapter }),
        ).resolves.toMatchObject({ ok: false, error: { code: "AI_DISABLED" } });
        expect(store.getSubject).not.toHaveBeenCalled();
        expect(store.reserve).not.toHaveBeenCalled();
      }
      const { store } = memory();
      await expect(
        generateDraft(actor, request, {
          store,
          adapter: draftGeneration({}).adapter,
        }),
      ).resolves.toMatchObject({ ok: true, data: { engine: "fixture" } });
      for (const spy of spies) expect(spy).not.toHaveBeenCalled();
    } finally {
      for (const spy of spies) spy.mockRestore();
    }
  });

  it("rejects browser-supplied engine or model fields before any call", async () => {
    const { store, review } = memory();
    for (const extra of [
      { engine: "model" },
      { modelId: "test-mock-model" },
      { SIGNAL_DRAFT_ENGINE: "model" },
    ]) {
      await expect(
        generateDraft(
          actor,
          { ...request, ...extra },
          { store, adapter: draftFixture },
        ),
      ).resolves.toMatchObject({ ok: false, error: { code: "INVALID_INPUT" } });
      await expect(
        regenerateDraft(
          actor,
          { ...regenerate(randomUUID(), 1), ...extra },
          { store, adapter: draftFixture },
        ),
      ).resolves.toMatchObject({ ok: false, error: { code: "INVALID_INPUT" } });
      await expect(
        reviewDraft(
          actor,
          {
            action: "approve",
            draftId: randomUUID(),
            expectedRevision: 1,
            operationKey: randomUUID(),
            reviewAttested: true,
            ...extra,
          },
          review,
        ),
      ).resolves.toMatchObject({ ok: false, error: { code: "INVALID_INPUT" } });
    }
    expect(store.getSubject).not.toHaveBeenCalled();
    expect(store.reserve).not.toHaveBeenCalled();
    expect(review.record).not.toHaveBeenCalled();
  });

  it("confines the AI SDK and the loopback transport to the approved local adapter", () => {
    const root = new URL("../../", import.meta.url);
    const sources = readdirSync(new URL("src/", root), { recursive: true })
      .map(String)
      .filter((file) => /\.(?:ts|tsx)$/.test(file))
      .map((file) => [
        file,
        readFileSync(new URL(`src/${file}`, root), "utf8"),
      ]);
    expect(sources.length).toBeGreaterThan(40);
    const ai = sources.filter(([file]) => file.startsWith("server/ai/"));
    expect(ai.map(([file]) => file).sort()).toEqual([
      "server/ai/draft-engine.ts",
      "server/ai/fixture-assessment.ts",
      "server/ai/fixture-draft.ts",
      "server/ai/local-model.ts",
      "server/ai/rules-assessment.ts",
    ]);
    const network =
      /["']node:(?:http|https|net|tls|dgram)["']|from\s+["'](?:ai|openai|ollama|@ai-sdk\/[^"']+|@anthropic-ai\/[^"']+)["']/;
    for (const [file, text] of sources) {
      // No global fetch in the AI boundary, and only the local adapter may
      // import the AI SDK or open a socket.
      if (file.startsWith("server/ai/"))
        expect(text, file).not.toMatch(/\bfetch\s*\(/);
      if (file === "server/ai/local-model.ts") continue;
      expect(text, file).not.toMatch(network);
    }
    const [, adapter] = sources.find(
      ([file]) => file === "server/ai/local-model.ts",
    )!;
    expect(
      [...adapter.matchAll(/from\s+["']([^"']+)["']/g)].map(([, name]) => name),
    ).toEqual([
      "node:http",
      "node:https",
      "@ai-sdk/openai-compatible",
      "ai",
      "zod",
      "../../domain/draft",
    ]);
    expect(adapter).not.toMatch(/process\.env|gateway|createGateway/);
    for (const [file, text] of sources) {
      expect(text, file).not.toMatch(
        /mock-draft-adapter|test-mock-model|tests\//,
      );
    }
    const manifest = JSON.parse(
      readFileSync(new URL("package.json", root), "utf8"),
    );
    const packages = Object.keys({
      ...manifest.dependencies,
      ...manifest.devDependencies,
    });
    expect(
      packages.filter((name) =>
        /^(?:ai|openai|ollama|langchain|node-llama-cpp|@ai-sdk\/|@anthropic-ai\/|@langchain\/|@huggingface\/)/.test(
          name,
        ),
      ),
    ).toEqual(["@ai-sdk/openai-compatible", "@huggingface/transformers", "ai"]);
    expect(manifest.dependencies.ai).toBe("7.1.1");
    // Speech-to-text for search dictation (D-44) runs in a browser worker.
    // It never drafts or assesses, and nothing on the server may import it.
    expect(manifest.dependencies["@huggingface/transformers"]).toBe("4.3.2");
    expect(
      sources
        .filter(([, text]) => /["']@huggingface\//.test(text))
        .map(([file]) => file),
    ).toEqual(["app/discovery/moonshine.worker.ts"]);
    expect(manifest.dependencies["@ai-sdk/openai-compatible"]).toBe("3.0.100");
  });
});
