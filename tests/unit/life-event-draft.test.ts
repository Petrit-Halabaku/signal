import { randomUUID } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import {
  evaluateConversation,
  verifiedDraftContext,
  type Assessment,
  type AssessmentSource,
} from "../../src/domain/assessment";
import {
  allowsDraftText,
  canApproveWording,
  fixtureDraftReply,
  openerPromptVersion,
  promptVersionFor,
  validateDraft,
  type Draft,
} from "../../src/domain/draft";
import {
  generateDraft,
  type DraftStore,
} from "../../src/features/review/generate-draft";
import { assessFixture } from "../../src/server/ai/fixture-assessment";
import { draftFixture } from "../../src/server/ai/fixture-draft";
import { mockModelIdentity } from "../fixtures/mock-draft-adapter";

// D-47: drafts for a life event. No model runs here: the "model" output is a
// literal string checked by the shared validation.
const events = [
  "Moved into our first house this weekend.",
  "We just welcomed our first baby last week.",
  "Just launched my own bakery after years of planning!",
];

function sourceOf(text: string): AssessmentSource {
  return {
    provider: "synthetic",
    fixtureId: "fixture-life-event-test",
    url: null,
    text,
    language: "en",
    sourceVersion: 1,
  };
}

async function contextOf(text: string) {
  const decision = await evaluateConversation(sourceOf(text), assessFixture);
  const assessment: Assessment = { ...decision!, id: randomUUID() };
  return {
    assessment,
    context: verifiedDraftContext(sourceOf(text), assessment)!,
  };
}

describe("life-event drafts (D-47)", () => {
  it.each(events)("has a policy-clean fixture opener for %s", async (event) => {
    const reply = fixtureDraftReply(event);
    expect(reply).toBeDefined();
    expect(allowsDraftText(reply!)).toBe(true);
    expect(reply).not.toMatch(/insur|policy|cover/i);
    const { context } = await contextOf(event);
    expect(context.kind).toBe("life_event");
    expect(promptVersionFor(context)).toBe(openerPromptVersion);
  });

  it("refuses generated opener wording that raises insurance", async () => {
    const { context } = await contextOf(events[0]);
    const output = (text: string) => ({
      status: "draft",
      text,
      evidenceQuotes: [events[0]],
      abstainReason: null,
    });
    expect(
      validateDraft(context, {
        ...mockModelIdentity,
        promptVersion: openerPromptVersion,
        output: output(
          "Congratulations on the move! A new home is a good moment to review your life insurance.",
        ),
      }),
    ).toEqual({ code: "UNSAFE_DRAFT" });
    expect(
      validateDraft(context, {
        ...mockModelIdentity,
        promptVersion: openerPromptVersion,
        output: output(
          "Congratulations on the move! How are you finding the new neighbourhood so far?",
        ),
      }),
    ).toEqual({
      text: "Congratulations on the move! How are you finding the new neighbourhood so far?",
      evidenceRefs: [0],
    });
  });

  it("lets a person edit an opener to mention insurance, judged by the shared policy", async () => {
    const { context } = await contextOf(events[0]);
    const draft = (origin: Draft["origin"]): Draft => ({
      id: randomUUID(),
      conversationId: randomUUID(),
      assessmentId: randomUUID(),
      sourceVersion: 1,
      revision: 1,
      state: "pending",
      text: "Congratulations on the move! Happy to answer any life insurance questions here.",
      origin,
      parentId: null,
      validationVersion: "draft-policy-v2",
      engine: origin === "operator_edit" ? null : "model",
      evidenceRefs: origin === "operator_edit" ? null : [0],
      updatedAt: "2026-12-09T20:00:00Z",
    });
    expect(canApproveWording(draft("operator_edit"), context)).toBe(true);
    expect(canApproveWording(draft("generated"), context)).toBe(false);
  });

  it("records opener-v1 for a life event and drafts the fixture opener", async () => {
    const text = `${events[1]} #NewBaby`;
    const { assessment } = await contextOf(text);
    const request = {
      runId: randomUUID(),
      conversationId: randomUUID(),
      assessmentId: assessment.id,
      operationKey: randomUUID(),
      sourceVersion: 1,
    };
    const store = {
      getSubject: vi
        .fn<DraftStore["getSubject"]>()
        .mockResolvedValue({ source: sourceOf(text), current: assessment }),
      reserve: vi
        .fn<DraftStore["reserve"]>()
        .mockResolvedValue({ executionId: randomUUID() }),
      finish: vi.fn<DraftStore["finish"]>(async ({ output }) => {
        if ("code" in output) return { code: output.code };
        return {
          draft: {
            id: randomUUID(),
            conversationId: request.conversationId,
            assessmentId: request.assessmentId,
            sourceVersion: 1,
            revision: 1,
            state: "pending",
            text: output.text,
            origin: "generated",
            parentId: null,
            validationVersion: "draft-policy-v2",
            engine: "fixture",
            evidenceRefs: output.evidenceRefs,
            updatedAt: "2026-12-09T20:00:00Z",
          },
        };
      }),
    };
    await expect(
      generateDraft({ id: randomUUID() }, request, {
        store,
        adapter: draftFixture,
      }),
    ).resolves.toMatchObject({
      ok: true,
      data: { text: fixtureDraftReply(events[1]) },
    });
    expect(store.reserve).toHaveBeenCalledWith(
      expect.objectContaining({
        identity: expect.objectContaining({
          engine: "fixture",
          promptVersion: openerPromptVersion,
        }),
      }),
    );
  });

  it("lets a generated opener congratulate on the announced baby, and nothing more", async () => {
    const { context } = await contextOf(events[1]);
    const attempt = (text: string, kind = context) =>
      validateDraft(kind, {
        ...mockModelIdentity,
        promptVersion: openerPromptVersion,
        output: {
          status: "draft",
          text,
          evidenceQuotes: [kind.evidenceQuotes[0]],
          abstainReason: null,
        },
      });
    const baby =
      "Congratulations on welcoming your first baby! The first weeks are such a whirlwind. How are things going so far?";
    expect(attempt(baby)).toEqual({ text: baby, evidenceRefs: [0] });
    expect(allowsDraftText(baby)).toBe(false);
    expect(
      attempt(
        "Congratulations on your first baby! Your partner must be thrilled too. How are things going?",
      ),
    ).toEqual({ code: "UNSAFE_DRAFT" });
    expect(
      attempt(
        "Congratulations on your baby! Since you have kids now, how are things going so far?",
      ),
    ).toEqual({ code: "UNSAFE_DRAFT" });
  });
});
