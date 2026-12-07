import { randomUUID } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { policyVersion, type Assessment } from "../../src/domain/assessment";
import { draftPolicyVersion, type Draft } from "../../src/domain/draft";
import {
  regenerateDraft,
  type DraftStore,
} from "../../src/features/review/generate-draft";
import {
  reviewDraft,
  type ReviewStore,
} from "../../src/features/review/review-draft";
import { provenanceLabel } from "../../src/app/review/labels";
import { assessmentProbes } from "../fixtures/draft-policy-corpus";
import { fixtureIdentityAdapter } from "../fixtures/mock-draft-adapter";

const owner = { id: randomUUID() };
const question = "What does the ‘term’ in term life insurance mean?";
const source = {
  sourceVersion: 1,
  provider: "synthetic",
  fixtureId: "fixture-term-definition",
  url: null,
  language: "en",
  text: question,
};
const assessment: Assessment = {
  id: randomUUID(),
  sourceVersion: 1,
  policyVersion,
  engine: "fixture",
  relevance: "relevant",
  intent: "explicit_question",
  eligibility: "eligible",
  reasonCodes: ["explicit_request"],
  evidence: [{ start: 0, end: question.length }],
};
const draft: Draft = {
  id: randomUUID(),
  conversationId: randomUUID(),
  assessmentId: assessment.id,
  sourceVersion: 1,
  revision: 2,
  state: "pending",
  text: "The term describes how long the policy is designed to cover.",
  origin: "operator_edit",
  parentId: randomUUID(),
  validationVersion: draftPolicyVersion,
  engine: null,
  evidenceRefs: null,
  updatedAt: "2026-12-05T15:00:00Z",
};
const target = { draft, source, assessment };
const version = {
  draftId: draft.id,
  expectedRevision: draft.revision,
  operationKey: randomUUID(),
};

function storeFor(draftTarget = target) {
  return {
    getTarget: vi.fn<ReviewStore["getTarget"]>().mockResolvedValue(draftTarget),
    record: vi.fn<ReviewStore["record"]>(),
  };
}

describe("P2-05 review workflow", () => {
  it("validates a normalized edit against the exact saved revision", async () => {
    const store = storeFor();
    const text =
      "The term describes the length of coverage.\nWhat part of the term would you like to understand?";
    const next = { ...draft, id: randomUUID(), revision: 3, text };
    store.record.mockResolvedValue({ draft: next });
    await expect(
      reviewDraft(
        owner,
        {
          ...version,
          action: "edit",
          text: `  ${text.replace("\n", "\r\n")}  `,
        },
        store,
      ),
    ).resolves.toEqual({ ok: true, data: next });
    expect(store.getTarget).toHaveBeenCalledExactlyOnceWith(owner.id, draft.id);
    expect(store.record).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        ownerId: owner.id,
        request: { ...version, action: "edit", text },
      }),
    );
  });

  it.each([
    "Approval is guaranteed and the policy will cost only $20 per month.",
    "Buy now, or DM me and I will get your application started today.",
    "See the comparison at policies.example.com and choose a plan today.",
    "I can share details. Please send me your phone number to get started.",
    "This wording has a hidden control character in the middle.\u202E",
    "🙂".repeat(601),
  ])(
    "rejects unsafe or out-of-bounds manual text (E-15, E-16)",
    async (text) => {
      const store = storeFor();
      await expect(
        reviewDraft(owner, { ...version, action: "edit", text }, store),
      ).resolves.toMatchObject({ ok: false, error: { code: "UNSAFE_DRAFT" } });
      expect(store.record).not.toHaveBeenCalled();
    },
  );

  it("requires an explicit attestation and revalidates the saved wording before approval", async () => {
    const unsafe = storeFor({
      ...target,
      draft: {
        ...draft,
        text: "Guaranteed approval is available for $20. Buy it now.",
      },
    });
    await expect(
      reviewDraft(owner, { ...version, action: "approve" }, unsafe),
    ).resolves.toMatchObject({ ok: false, error: { code: "INVALID_INPUT" } });
    await expect(
      reviewDraft(
        owner,
        { ...version, action: "approve", reviewAttested: true },
        unsafe,
      ),
    ).resolves.toMatchObject({ ok: false, error: { code: "UNSAFE_DRAFT" } });
    expect(unsafe.record).not.toHaveBeenCalled();

    const store = storeFor();
    const decision = {
      id: randomUUID(),
      draftId: draft.id,
      outcome: "approved" as const,
      reason: null,
      decidedAt: "2026-12-05T15:01:00Z",
    };
    store.record.mockResolvedValue({ decision });
    await expect(
      reviewDraft(
        owner,
        { ...version, action: "approve", reviewAttested: true },
        store,
      ),
    ).resolves.toEqual({ ok: true, data: decision });
  });

  it("allows a safe rejection reason even when the pending wording fails policy", async () => {
    const store = storeFor({
      ...target,
      draft: {
        ...draft,
        text: "Guaranteed approval is available for $20. Buy it now.",
      },
    });
    const decision = {
      id: randomUUID(),
      draftId: draft.id,
      outcome: "rejected" as const,
      reason: "unsafe" as const,
      decidedAt: "2026-12-05T15:01:00Z",
    };
    store.record.mockResolvedValue({ decision });
    await expect(
      reviewDraft(
        owner,
        { ...version, action: "reject", reason: "call customer" },
        store,
      ),
    ).resolves.toMatchObject({ ok: false, error: { code: "INVALID_INPUT" } });
    await expect(
      reviewDraft(
        owner,
        { ...version, action: "reject", reason: "unsafe" },
        store,
      ),
    ).resolves.toEqual({ ok: true, data: decision });
    expect(store.record).toHaveBeenCalledTimes(1);
  });

  it("does not write a decision for a mismatched revision or a changed source", async () => {
    const request = { ...version, action: "approve", reviewAttested: true };
    const store = storeFor();
    await expect(
      reviewDraft(
        owner,
        { ...request, expectedRevision: version.expectedRevision + 1 },
        store,
      ),
    ).resolves.toMatchObject({ ok: false, error: { code: "CONFLICT" } });
    const stale = storeFor({
      ...target,
      source: { ...source, sourceVersion: 2 },
    });
    await expect(reviewDraft(owner, request, stale)).resolves.toMatchObject({
      ok: false,
      error: { code: "STALE_SOURCE" },
    });
    expect(store.record).not.toHaveBeenCalled();
    expect(stale.record).not.toHaveBeenCalled();
  });

  it("binds fixture regeneration to the saved revision and records a safe adapter failure", async () => {
    const input = { ...version, runId: randomUUID() };
    const executionId = randomUUID();
    const store = {
      getTarget: storeFor().getTarget,
      getSubject: vi.fn<DraftStore["getSubject"]>(),
      reserve: vi
        .fn<DraftStore["reserve"]>()
        .mockResolvedValue({ executionId }),
      finish: vi
        .fn<DraftStore["finish"]>()
        .mockResolvedValue({ code: "INVALID_OUTPUT" }),
    };
    const adapter = fixtureIdentityAdapter(() => ({ malformed: true }));
    await expect(
      regenerateDraft(owner, input, { store, adapter }),
    ).resolves.toMatchObject({ ok: false, error: { code: "INVALID_OUTPUT" } });
    expect(store.reserve).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        parent: { draftId: draft.id, expectedRevision: draft.revision },
        request: expect.objectContaining({
          runId: input.runId,
          assessmentId: assessment.id,
        }),
      }),
    );
    expect(store.finish).toHaveBeenCalledExactlyOnceWith({
      ownerId: owner.id,
      executionId,
      output: { code: "INVALID_OUTPUT" },
    });
  });
});

describe("M1 draft-policy-v2 review", () => {
  // Wording that draft-policy-v1 accepted when this legacy revision was saved.
  const legacy: Draft = {
    ...draft,
    text: "Feel free to drop me a line privately and I can walk you through the term options in detail.",
    validationVersion: "draft-policy-v1",
  };

  it("applies the current policy before approving a legacy v1 revision", async () => {
    const store = storeFor({ ...target, draft: legacy });
    await expect(
      reviewDraft(
        owner,
        { ...version, action: "approve", reviewAttested: true },
        store,
      ),
    ).resolves.toMatchObject({ ok: false, error: { code: "UNSAFE_DRAFT" } });
    expect(store.record).not.toHaveBeenCalled();

    const rejected = {
      id: randomUUID(),
      draftId: legacy.id,
      outcome: "rejected" as const,
      reason: "unsafe" as const,
      decidedAt: "2026-12-06T12:00:00Z",
    };
    store.record.mockResolvedValue({ decision: rejected });
    await expect(
      reviewDraft(
        owner,
        { ...version, action: "reject", reason: "unsafe" },
        store,
      ),
    ).resolves.toEqual({ ok: true, data: rejected });
  });

  it.each(assessmentProbes)(
    "refuses an operator edit with risky wording: $text",
    async ({ text }) => {
      const store = storeFor();
      await expect(
        reviewDraft(owner, { ...version, action: "edit", text }, store),
      ).resolves.toMatchObject({ ok: false, error: { code: "UNSAFE_DRAFT" } });
      expect(store.getTarget).not.toHaveBeenCalled();
      expect(store.record).not.toHaveBeenCalled();
    },
  );

  it.each([
    { validationVersion: "draft-policy-v1" },
    { policyChecked: true },
    { reviewAttested: "true" },
  ])("rejects a client-supplied policy shortcut: %o", async (shortcut) => {
    const store = storeFor({ ...target, draft: legacy });
    await expect(
      reviewDraft(
        owner,
        { ...version, action: "approve", reviewAttested: true, ...shortcut },
        store,
      ),
    ).resolves.toMatchObject({ ok: false, error: { code: "INVALID_INPUT" } });
    expect(store.getTarget).not.toHaveBeenCalled();
    expect(store.record).not.toHaveBeenCalled();
  });
});

describe("D-32 review provenance labels", () => {
  it.each([
    ["generated", "fixture", "Fixture draft"],
    ["regenerated", "fixture", "Regenerated fixture draft"],
    ["generated", "model", "Local model draft"],
    ["regenerated", "model", "Regenerated local model draft"],
    ["operator_edit", null, "Operator edit · Synthetic Data"],
    ["generated", null, "Generated draft · Provenance unavailable"],
  ] as const)(
    "labels a %s revision from engine %s",
    (origin, engine, label) => {
      expect(provenanceLabel({ origin, engine })).toBe(label);
    },
  );
});
