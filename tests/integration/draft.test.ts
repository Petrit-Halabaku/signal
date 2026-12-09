import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Result } from "../../src/domain/discovery";
import {
  fixtureDraftIdentity,
  type Draft,
  type DraftRequest,
} from "../../src/domain/draft";
import type { SearchProvider } from "../../src/domain/provider";
import { assessConversation } from "../../src/features/assessment/assess-conversation";
import { startDiscovery } from "../../src/features/discovery/start-discovery";
import {
  generateDraft,
  regenerateDraft,
} from "../../src/features/review/generate-draft";
import { parseReviewOptions } from "../../src/features/review/read-options";
import { reviewDraft } from "../../src/features/review/review-draft";
import { assessFixture } from "../../src/server/ai/fixture-assessment";
import { draftFixture } from "../../src/server/ai/fixture-draft";
import { createLocalModelDraft } from "../../src/server/ai/local-model";
import {
  fixtureIdentityAdapter,
  mockModelAdapter,
} from "../fixtures/mock-draft-adapter";
import { assessmentStore } from "../../src/server/persistence/assessment";
import {
  discoveryStore,
  listMemberships,
} from "../../src/server/persistence/discovery";
import {
  draftStore,
  getReview,
  listDrafts,
  reviewStore,
} from "../../src/server/persistence/draft";
import { syntheticProvider } from "../../src/server/providers/synthetic";
import {
  executeLocalSql,
  queryLocalStack,
} from "../../scripts/local-stack.mjs";
import { localOperators, type Operator } from "./local-operators";

vi.mock("server-only", () => ({}));

const users = localOperators();
const { writer } = users;
const comparison = "fixture-term-comparison";
const termQuestion = "What does the ‘term’ in term life insurance mean?";
const changedSource: SearchProvider = {
  key: "synthetic",
  async searchPage() {
    return {
      records: [
        {
          externalId: comparison,
          sourceUrl: null,
          language: "en",
          postedAt: null,
          text: termQuestion,
          tags: ["lifeinsurance"],
        },
      ],
    };
  },
};

async function search(operator: Operator, provider = syntheticProvider) {
  const run = await startDiscovery(
    operator,
    {
      provider: "synthetic",
      query: "term #lifeinsurance",
      operationKey: randomUUID(),
    },
    {
      store: discoveryStore(operator.client, writer),
      providers: { synthetic: provider },
    },
  );
  if (!run.ok) throw new Error(run.error.code);
  return run.data.id;
}

async function eligible(
  operator: Operator,
  runId: string,
  fixtureId = comparison,
) {
  const sources = await listMemberships(operator.client, operator.id, runId);
  const source = sources.find(
    ({ conversation }) => conversation.source.externalId === fixtureId,
  )?.conversation;
  if (!source) throw new Error("Missing synthetic fixture");
  const request = {
    runId,
    conversationId: source.id,
    sourceVersion: source.version,
    operationKey: randomUUID(),
  };
  const result = await assessConversation(operator, request, {
    store: assessmentStore(operator.client, writer),
    adapter: assessFixture,
  });
  if (!result.ok || result.data.eligibility !== "eligible")
    throw new Error("Expected an eligible fixture assessment");
  return {
    ...request,
    assessmentId: result.data.id,
    operationKey: randomUUID(),
  };
}

describe("P2-04 fixture drafts through local Supabase", () => {
  let operator: Operator;
  let input: DraftRequest;
  let store: ReturnType<typeof draftStore>;

  beforeEach(async () => {
    operator = await users.createOperator();
    input = await eligible(operator, await search(operator));
    store = draftStore(operator.client, writer);
  });
  afterEach(users.cleanup);

  it("persists a reviewable draft and provenance exactly once, with owner-only access", async () => {
    const other = await users.createOperator();
    const adapter = fixtureIdentityAdapter(draftFixture.propose);
    const result = await generateDraft(operator, input, { store, adapter });
    expect(result).toMatchObject({
      ok: true,
      data: { revision: 1, state: "pending" },
    });
    if (!result.ok) throw new Error(result.error.code);
    const { id } = result.data;
    await expect(
      generateDraft(operator, input, { store, adapter }),
    ).resolves.toEqual(result);
    expect(adapter.propose).toHaveBeenCalledTimes(1);

    await expect(
      getReview(operator.client, operator.id, id),
    ).resolves.toMatchObject({
      draft: result.data,
      assessment: { id: input.assessmentId, eligibility: "eligible" },
      source: { fixtureId: comparison },
    });
    const executions = await writer
      .from("ai_executions")
      .select(
        "assessment_id, status, operation, engine, prompt_version, model_id, reserved_microusd, result_id",
      )
      .eq("owner_id", operator.id);
    expect(executions.error).toBeNull();
    expect(executions.data).toEqual([
      {
        assessment_id: input.assessmentId,
        status: "succeeded",
        operation: "generate",
        engine: "fixture",
        prompt_version: "draft-v1",
        model_id: "fixture-draft-v1",
        reserved_microusd: 0,
        result_id: id,
      },
    ]);
    expect(
      (
        await operator.client
          .from("audit_events")
          .select("id")
          .eq("action", "draft.generated")
      ).data,
    ).toHaveLength(1);
    expect(
      (await operator.client.from("ai_executions").select("id")).error,
    ).not.toBeNull();
    expect(
      (await users.anonymous().from("response_drafts").select("id")).error,
    ).not.toBeNull();
    expect(
      (await other.client.from("response_drafts").select("id").eq("id", id))
        .data,
    ).toEqual([]);
    await expect(getReview(other.client, operator.id, id)).resolves.toBeNull();
    expect(
      (
        await operator.client
          .from("response_drafts")
          .update({ body: "This should be denied." })
          .eq("id", id)
      ).error,
    ).not.toBeNull();
    // The full current signature, so the refusal is the missing grant and
    // not an unknown function.
    expect(
      (
        await operator.client.rpc("reserve_draft_generation", {
          p_owner_id: operator.id,
          p_run_id: input.runId,
          p_conversation_id: input.conversationId,
          p_assessment_id: input.assessmentId,
          p_source_version: input.sourceVersion,
          p_operation_key: randomUUID(),
          p_request_id: randomUUID(),
          p_input_hash: "a".repeat(64),
          p_engine: "fixture",
          p_model_id: "fixture-draft-v1",
          p_prompt_version: "draft-v1",
        })
      ).error?.code,
    ).toBe("42501");
    await expect(
      generateDraft(other, input, {
        store: draftStore(other.client, writer),
        adapter,
      }),
    ).resolves.toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
    expect(adapter.propose).toHaveBeenCalledTimes(1);

    const definition = await eligible(
      operator,
      input.runId,
      "fixture-term-definition",
    );
    await expect(
      generateDraft(
        operator,
        { ...definition, operationKey: input.operationKey },
        {
          store,
          adapter,
        },
      ),
    ).resolves.toMatchObject({ ok: false, error: { code: "CONFLICT" } });
    const second = await generateDraft(operator, definition, {
      store,
      adapter,
    });
    expect(second).toMatchObject({
      ok: true,
      data: { text: expect.stringContaining("the term is the period") },
    });
    if (!second.ok) throw new Error(second.error.code);
    const options = parseReviewOptions({ limit: "1" });
    if (!options) throw new Error("Invalid inbox options");
    const firstPage = await listDrafts(operator.client, operator.id, options);
    expect(firstPage.items).toEqual([second.data]);
    const next =
      firstPage.nextCursor &&
      parseReviewOptions({ limit: "1", cursor: firstPage.nextCursor });
    if (!next) throw new Error("Missing inbox cursor");
    await expect(
      listDrafts(operator.client, operator.id, next),
    ).resolves.toEqual({ items: [result.data], nextCursor: null });
  });

  it("records an invalid output once and lets a fresh attempt recover without overrunning the pending slot", async () => {
    const invalid = fixtureIdentityAdapter(() => ({ unexpected: true }));
    const failed = await generateDraft(operator, input, {
      store,
      adapter: invalid,
    });
    expect(failed).toMatchObject({
      ok: false,
      error: { code: "INVALID_OUTPUT" },
    });
    await expect(
      generateDraft(operator, input, { store, adapter: invalid }),
    ).resolves.toEqual(failed);
    expect(invalid.propose).toHaveBeenCalledTimes(1);
    expect(
      (await operator.client.from("response_drafts").select("id")).data,
    ).toEqual([]);
    expect(
      (
        await operator.client
          .from("audit_events")
          .select("reason_code")
          .eq("action", "draft.generation_failed")
      ).data,
    ).toEqual([{ reason_code: "INVALID_OUTPUT" }]);

    const result = await generateDraft(
      operator,
      { ...input, operationKey: randomUUID() },
      { store, adapter: draftFixture },
    );
    if (!result.ok) throw new Error(result.error.code);
    await expect(
      generateDraft(
        operator,
        { ...input, operationKey: randomUUID() },
        {
          store,
          adapter: invalid,
        },
      ),
    ).resolves.toMatchObject({ ok: false, error: { code: "CONFLICT" } });
    expect(invalid.propose).toHaveBeenCalledTimes(1);
    await expect(
      getReview(operator.client, operator.id, result.data.id),
    ).resolves.toMatchObject({ draft: result.data });
  });

  it("reserves one concurrent attempt and rejects completion after a source change (E-19, E-23)", async () => {
    let entered!: () => void;
    const called = new Promise<void>((resolve) => {
      entered = resolve;
    });
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const adapter = fixtureIdentityAdapter(
      async (...args: Parameters<typeof draftFixture.propose>) => {
        entered();
        await gate;
        return draftFixture.propose(...args);
      },
    );
    const worker = generateDraft(operator, input, { store, adapter });
    try {
      await Promise.race([
        called,
        worker.then(() => {
          throw new Error("Draft attempt ended before inference");
        }),
      ]);
      await expect(
        generateDraft(
          operator,
          { ...input, operationKey: randomUUID() },
          {
            store,
            adapter,
          },
        ),
      ).resolves.toMatchObject({ ok: false, error: { code: "BUSY" } });
      expect(adapter.propose).toHaveBeenCalledTimes(1);
      await search(operator, changedSource);
    } finally {
      release();
    }
    await expect(worker).resolves.toMatchObject({
      ok: false,
      error: { code: "STALE_SOURCE" },
    });
    expect(
      (await operator.client.from("response_drafts").select("id")).data,
    ).toEqual([]);
    expect(
      (
        await writer
          .from("ai_executions")
          .select("status, error_code")
          .eq("owner_id", operator.id)
      ).data,
    ).toEqual([{ status: "failed", error_code: "STALE_SOURCE" }]);
  });

  it("withdraws and scrubs pending drafts when a source changes or expires (E-19)", async () => {
    const result = await generateDraft(operator, input, {
      store,
      adapter: draftFixture,
    });
    if (!result.ok) throw new Error(result.error.code);
    const newRun = await search(operator, changedSource);
    const nextInput = await eligible(operator, newRun);
    const second = await generateDraft(operator, nextInput, {
      store,
      adapter: draftFixture,
    });
    expect(second).toMatchObject({
      ok: true,
      data: { sourceVersion: 2, revision: 2 },
    });
    if (!second.ok) throw new Error(second.error.code);
    await expect(
      getReview(operator.client, operator.id, result.data.id),
    ).resolves.toBeNull();

    const yesterday = new Date(Date.now() - 86_400_000).toISOString();
    const lastMonth = new Date(Date.now() - 31 * 86_400_000).toISOString();
    const expired = await writer
      .from("conversations")
      .update({
        first_seen_at: lastMonth,
        last_seen_at: lastMonth,
        expires_at: yesterday,
      })
      .eq("owner_id", operator.id)
      .eq("id", input.conversationId);
    expect(expired.error).toBeNull();
    await expect(
      getReview(operator.client, operator.id, second.data.id),
    ).resolves.toBeNull();
    const hidden = await writer
      .from("response_drafts")
      .select("state, body")
      .eq("owner_id", operator.id);
    expect(hidden.error).toBeNull();
    expect(hidden.data).toEqual([
      { state: "withdrawn", body: null },
      { state: "withdrawn", body: null },
    ]);
    // Repeated invalidation should leave the two receipts unchanged.
    const repeated = await writer
      .from("conversations")
      .update({
        expires_at: new Date(Date.now() - 2 * 86_400_000).toISOString(),
      })
      .eq("id", input.conversationId);
    expect(repeated.error).toBeNull();
    const withdrawals = await operator.client
      .from("audit_events")
      .select("entity_id, entity_kind, from_state, to_state, reason_code")
      .eq("action", "draft.withdrawn");
    expect(withdrawals.error).toBeNull();
    expect(withdrawals.data).toHaveLength(2);
    expect(withdrawals.data).toEqual(
      expect.arrayContaining(
        [result.data.id, second.data.id].map((id) => ({
          entity_id: id,
          entity_kind: "response_draft",
          from_state: "pending",
          to_state: "withdrawn",
          reason_code: "STALE_SOURCE",
        })),
      ),
    );
    const other = await users.createOperator();
    expect(
      (
        await other.client
          .from("audit_events")
          .select("id")
          .eq("action", "draft.withdrawn")
      ).data,
    ).toEqual([]);
  });

  it("expires an abandoned lease and rejects late completion (E-17)", async () => {
    const abandoned = await writer
      .from("ai_executions")
      .insert({
        owner_id: operator.id,
        run_id: input.runId,
        conversation_id: input.conversationId,
        assessment_id: input.assessmentId,
        source_version: input.sourceVersion,
        operation_key: randomUUID(),
        request_id: randomUUID(),
        input_hash: "1".repeat(64),
        engine: "fixture",
        model_id: "fixture-draft-v1",
        prompt_version: "draft-v1",
        started_at: new Date(Date.now() - 15_000).toISOString(),
        lease_expires_at: new Date(Date.now() - 3_000).toISOString(),
      })
      .select("id")
      .single();
    if (abandoned.error) throw new Error(abandoned.error.code);
    const result = await generateDraft(operator, input, {
      store,
      adapter: draftFixture,
    });
    if (!result.ok) throw new Error(result.error.code);
    if (result.data.text === null)
      throw new Error("Missing stored fixture wording");
    await expect(
      store.finish({
        ownerId: operator.id,
        executionId: abandoned.data.id,
        output: { text: result.data.text, evidenceRefs: [0] },
      }),
    ).resolves.toMatchObject({ code: "AI_FAILED" });
    expect(
      (await operator.client.from("response_drafts").select("id")).data,
    ).toEqual([{ id: result.data.id }]);
    expect(
      (
        await writer
          .from("ai_executions")
          .select("status")
          .eq("id", abandoned.data.id)
          .single()
      ).data,
    ).toEqual({ status: "expired" });
  });

  it("caps reservations at six per run and twenty per UTC day before calling the fixture (E-23)", async () => {
    const adapter = fixtureIdentityAdapter(() => ({
      status: "abstain",
      text: null,
      evidenceQuotes: [],
      abstainReason: "uncertain",
    }));
    const runIds = [input.runId];
    for (let i = 0; i < 3; i++) runIds.push(await search(operator));
    for (const [index, runId] of runIds.entries()) {
      const remaining = index === 3 ? 2 : 6;
      for (let attempt = 0; attempt < remaining; attempt++) {
        await expect(
          generateDraft(
            operator,
            { ...input, runId, operationKey: randomUUID() },
            { store, adapter },
          ),
        ).resolves.toMatchObject({ ok: false, error: { code: "AI_FAILED" } });
      }
      await expect(
        generateDraft(
          operator,
          { ...input, runId, operationKey: randomUUID() },
          { store, adapter },
        ),
      ).resolves.toMatchObject({ ok: false, error: { code: "RATE_LIMITED" } });
    }
    expect(adapter.propose).toHaveBeenCalledTimes(20);
    const stored = await writer
      .from("ai_executions")
      .select("reserved_microusd")
      .eq("owner_id", operator.id);
    expect(stored.error).toBeNull();
    expect(stored.data).toEqual(
      Array.from({ length: 20 }, () => ({ reserved_microusd: 0 })),
    );
  }, 15_000);
});

function dataOf<T>(result: Result<T>): T {
  if (!result.ok) throw new Error(result.error.code);
  return result.data;
}

function versionOf(draft: Draft) {
  return {
    draftId: draft.id,
    expectedRevision: draft.revision,
    operationKey: randomUUID(),
  };
}

const safeEdit =
  "When comparing term and whole life insurance, what would you like to know about how long each policy is designed to last?";

describe("P2-05 revisions and decisions through local Supabase", () => {
  let owner: Operator;
  let input: DraftRequest;
  let original: Draft;
  let mutations: ReturnType<typeof reviewStore>;
  let generation: ReturnType<typeof draftStore>;

  beforeEach(async () => {
    owner = await users.createOperator();
    input = await eligible(owner, await search(owner));
    mutations = reviewStore(owner.client, writer);
    generation = draftStore(owner.client, writer);
    original = dataOf(
      await generateDraft(owner, input, {
        store: generation,
        adapter: draftFixture,
      }),
    );
  });
  afterEach(users.cleanup);

  it("supersedes wording atomically and replays the saved revision while rejecting stale edits", async () => {
    const request = { ...versionOf(original), action: "edit", text: safeEdit };
    await expect(
      reviewDraft(
        owner,
        {
          ...request,
          text: "You are guaranteed coverage for $20. Apply right away.",
        },
        mutations,
      ),
    ).resolves.toMatchObject({ ok: false, error: { code: "UNSAFE_DRAFT" } });
    const result = await reviewDraft(owner, request, mutations);
    expect(result).toMatchObject({
      ok: true,
      data: {
        revision: 2,
        state: "pending",
        origin: "operator_edit",
        parentId: original.id,
        assessmentId: original.assessmentId,
        text: safeEdit,
      },
    });
    await expect(reviewDraft(owner, request, mutations)).resolves.toEqual(
      result,
    );
    for (const stale of [
      { ...request, operationKey: randomUUID() },
      { ...request, text: safeEdit + " What else would help?" },
    ]) {
      await expect(reviewDraft(owner, stale, mutations)).resolves.toMatchObject(
        { ok: false, error: { code: "CONFLICT" } },
      );
    }
    await expect(
      getReview(owner.client, owner.id, original.id),
    ).resolves.toMatchObject({
      draft: { state: "superseded", text: original.text, revision: 1 },
    });
    const pending = await owner.client
      .from("response_drafts")
      .select("revision")
      .eq("state", "pending");
    expect(pending.data).toEqual([{ revision: 2 }]);
    const audit = await owner.client
      .from("audit_events")
      .select("entity_kind, from_state, to_state")
      .eq("action", "draft.edited");
    expect(audit.data).toEqual([
      {
        entity_kind: "response_draft",
        from_state: "pending",
        to_state: "pending",
      },
    ]);
  });

  it("keeps the pending wording on failed regeneration and stores one successful replacement on retry", async () => {
    const request = { ...versionOf(original), runId: input.runId };
    const unsafe = fixtureIdentityAdapter(() => ({
      status: "draft",
      text: "Approval is guaranteed at $20 a month. Call us today.",
      evidenceQuotes: [
        "What questions should I ask when comparing term and whole life insurance?",
      ],
      abstainReason: null,
    }));
    const failed = await regenerateDraft(owner, request, {
      store: generation,
      adapter: unsafe,
    });
    expect(failed).toMatchObject({
      ok: false,
      error: { code: "UNSAFE_DRAFT" },
    });
    await expect(
      regenerateDraft(owner, request, { store: generation, adapter: unsafe }),
    ).resolves.toEqual(failed);
    expect(unsafe.propose).toHaveBeenCalledTimes(1);
    await expect(
      getReview(owner.client, owner.id, original.id),
    ).resolves.toMatchObject({ draft: original });
    await expect(
      regenerateDraft(
        owner,
        { ...request, runId: randomUUID(), operationKey: randomUUID() },
        {
          store: generation,
          adapter: unsafe,
        },
      ),
    ).resolves.toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
    expect(unsafe.propose).toHaveBeenCalledTimes(1);

    const retry = { ...request, operationKey: randomUUID() };
    const fixture = fixtureIdentityAdapter(draftFixture.propose);
    const next = await regenerateDraft(owner, retry, {
      store: generation,
      adapter: fixture,
    });
    expect(next).toMatchObject({
      ok: true,
      data: {
        revision: 2,
        origin: "regenerated",
        state: "pending",
        parentId: original.id,
      },
    });
    await expect(
      regenerateDraft(owner, retry, { store: generation, adapter: fixture }),
    ).resolves.toEqual(next);
    expect(fixture.propose).toHaveBeenCalledTimes(1);
    const attempts = await writer
      .from("ai_executions")
      .select("status, parent_id, expected_revision, reserved_microusd")
      .eq("owner_id", owner.id)
      .eq("operation", "regenerate")
      .order("started_at");
    expect(attempts.data).toEqual(
      ["failed", "succeeded"].map((status) => ({
        status,
        parent_id: original.id,
        expected_revision: original.revision,
        reserved_microusd: 0,
      })),
    );
  });

  it("keeps a newer edit when a reserved regeneration finishes late", async () => {
    let entered!: () => void;
    let release!: () => void;
    const called = new Promise<void>((resolve) => {
      entered = resolve;
    });
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const adapter = fixtureIdentityAdapter(
      async (...args: Parameters<typeof draftFixture.propose>) => {
        entered();
        await gate;
        return draftFixture.propose(...args);
      },
    );
    const worker = regenerateDraft(
      owner,
      { ...versionOf(original), runId: input.runId },
      { store: generation, adapter },
    );
    try {
      await Promise.race([
        called,
        worker.then(() => {
          throw new Error("Regeneration ended before fixture call");
        }),
      ]);
      await expect(
        reviewDraft(
          owner,
          { ...versionOf(original), action: "edit", text: safeEdit },
          mutations,
        ),
      ).resolves.toMatchObject({
        ok: true,
        data: { state: "pending", revision: 2 },
      });
    } finally {
      release();
    }
    await expect(worker).resolves.toMatchObject({
      ok: false,
      error: { code: "CONFLICT" },
    });
    const pending = await owner.client
      .from("response_drafts")
      .select("revision, body")
      .eq("state", "pending");
    expect(pending.data).toEqual([{ revision: 2, body: safeEdit }]);
  });

  it("commits one competing approval or rejection and replays the winner (E-20)", async () => {
    const approval = {
      ...versionOf(original),
      action: "approve",
      reviewAttested: true,
    };
    const rejection = {
      ...versionOf(original),
      action: "reject",
      reason: "unsafe",
    };
    const [approve, reject] = await Promise.all([
      reviewDraft(owner, approval, mutations),
      reviewDraft(owner, rejection, mutations),
    ]);
    const [winner, loser, request] = approve.ok
      ? [approve, reject, approval]
      : [reject, approve, rejection];
    expect(loser).toMatchObject({ ok: false, error: { code: "CONFLICT" } });
    const decision = dataOf(winner);
    if (!("outcome" in decision)) throw new Error("Expected review decision");
    expect(decision.draftId).toBe(original.id);
    await expect(reviewDraft(owner, request, mutations)).resolves.toEqual(
      winner,
    );
    await expect(
      getReview(owner.client, owner.id, original.id),
    ).resolves.toMatchObject({
      decision,
      draft: { state: decision.outcome, text: original.text },
    });
    const audit = await owner.client
      .from("audit_events")
      .select("entity_id, from_state, to_state, reason_code")
      .eq("action", "draft.decided");
    expect(audit.data).toEqual([
      {
        entity_id: decision.id,
        from_state: "pending",
        to_state: decision.outcome,
        reason_code: decision.reason,
      },
    ]);
    const decisions = await writer
      .from("review_decisions")
      .select("draft_id, outcome, review_attested")
      .eq("owner_id", owner.id);
    expect(decisions.data).toEqual([
      {
        draft_id: original.id,
        outcome: decision.outcome,
        review_attested: decision.outcome === "approved",
      },
    ]);
    await expect(
      generateDraft(
        owner,
        { ...input, operationKey: randomUUID() },
        { store: generation, adapter: draftFixture },
      ),
    ).resolves.toMatchObject({ ok: false, error: { code: "CONFLICT" } });
  });

  it("isolates review records and seals approved wording when the source changes", async () => {
    const other = await users.createOperator();
    const approved = {
      ...versionOf(original),
      action: "approve",
      reviewAttested: true,
    };
    await expect(
      reviewDraft(other, approved, reviewStore(other.client, writer)),
    ).resolves.toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
    expect(
      (
        await owner.client.rpc("record_draft_review", {
          p_owner_id: owner.id,
          p_draft_id: original.id,
          p_expected_revision: original.revision,
          p_operation_key: randomUUID(),
          p_request_id: randomUUID(),
          p_input_hash: "5".repeat(64),
          p_action: "approve",
          p_review_attested: true,
        })
      ).error,
    ).not.toBeNull();

    const result = await reviewDraft(owner, approved, mutations);
    const decision = dataOf(result);
    if (!("outcome" in decision)) throw new Error("Expected approved decision");
    expect(
      (
        await other.client
          .from("review_decisions")
          .select("id")
          .eq("id", decision.id)
      ).data,
    ).toEqual([]);
    expect(
      (await users.anonymous().from("review_decisions").select("id")).error,
    ).not.toBeNull();
    expect(
      (
        await owner.client
          .from("review_decisions")
          .update({ outcome: "rejected" })
          .eq("id", decision.id)
      ).error,
    ).not.toBeNull();

    await search(owner, changedSource);
    await expect(
      getReview(owner.client, owner.id, original.id),
    ).resolves.toMatchObject({
      draft: { state: "approved", text: null },
      source: null,
      assessment: null,
      decision,
    });
    await expect(reviewDraft(owner, approved, mutations)).resolves.toEqual(
      result,
    );
    await expect(
      reviewDraft(
        owner,
        { ...versionOf(original), action: "reject", reason: "other" },
        mutations,
      ),
    ).resolves.toMatchObject({ ok: false, error: { code: "STALE_SOURCE" } });
  });

  it("rejects approval when the pending revision, source eligibility, or expiry changes", async () => {
    const approval = {
      ...versionOf(original),
      action: "approve",
      reviewAttested: true,
    };
    await expect(
      reviewDraft(owner, { ...approval, expectedRevision: 999 }, mutations),
    ).resolves.toMatchObject({ ok: false, error: { code: "CONFLICT" } });

    const excludedProvider: SearchProvider = {
      ...changedSource,
      async searchPage(query, signal) {
        const page = await changedSource.searchPage(query, signal);
        return {
          records: page.records.map((record) => ({
            ...record,
            text: "I’m grieving a recent bereavement and have a life insurance question.",
          })),
        };
      },
    };
    const excludedRun = await search(owner, excludedProvider);
    const excluded = dataOf(
      await assessConversation(
        owner,
        {
          conversationId: input.conversationId,
          runId: excludedRun,
          sourceVersion: 2,
          operationKey: randomUUID(),
        },
        {
          store: assessmentStore(owner.client, writer),
          adapter: assessFixture,
        },
      ),
    );
    expect(excluded.eligibility).toBe("excluded");
    await expect(
      reviewDraft(owner, approval, mutations),
    ).resolves.toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });

    const anotherInput = await eligible(
      owner,
      input.runId,
      "fixture-term-definition",
    );
    const another = dataOf(
      await generateDraft(owner, anotherInput, {
        store: generation,
        adapter: draftFixture,
      }),
    );
    const yesterday = new Date(Date.now() - 86_400_000).toISOString();
    const lastMonth = new Date(Date.now() - 31 * 86_400_000).toISOString();
    const expired = await writer
      .from("conversations")
      .update({
        first_seen_at: lastMonth,
        last_seen_at: lastMonth,
        expires_at: yesterday,
      })
      .eq("owner_id", owner.id)
      .eq("id", another.conversationId);
    expect(expired.error).toBeNull();
    await expect(
      reviewDraft(
        owner,
        { ...versionOf(another), action: "approve", reviewAttested: true },
        mutations,
      ),
    ).resolves.toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
    expect(
      (await owner.client.from("review_decisions").select("id")).data,
    ).toEqual([]);
  });
});

// Wording that draft-policy-v1 accepted and draft-policy-v2 rejects.
const legacyWording =
  "Feel free to drop me a line privately and I can walk you through the term options in detail.";

// Simulates a revision saved before draft-policy-v2. Superuser SQL bypasses
// the insert trigger only for an existing row; the app cannot write this.
function markLegacy(id: string, body?: string) {
  executeLocalSql(
    "update public.response_drafts set validation_version = 'draft-policy-v1'" +
      (body ? ", body = '" + body.replaceAll("'", "''") + "'" : "") +
      " where id = '" +
      id +
      "'",
  );
}

describe("M1 draft-policy-v2 through local Supabase", () => {
  let owner: Operator;
  let input: DraftRequest;
  let original: Draft;
  let mutations: ReturnType<typeof reviewStore>;

  beforeEach(async () => {
    owner = await users.createOperator();
    input = await eligible(owner, await search(owner));
    mutations = reviewStore(owner.client, writer);
    original = dataOf(
      await generateDraft(owner, input, {
        store: draftStore(owner.client, writer),
        adapter: draftFixture,
      }),
    );
  });
  afterEach(users.cleanup);

  it("replaces a legacy v1 revision through regeneration under v2", async () => {
    markLegacy(original.id, legacyWording);
    const replacement = dataOf(
      await regenerateDraft(
        owner,
        { ...versionOf(original), runId: input.runId },
        { store: draftStore(owner.client, writer), adapter: draftFixture },
      ),
    );
    expect(replacement).toMatchObject({
      revision: 2,
      origin: "regenerated",
      state: "pending",
      parentId: original.id,
      validationVersion: "draft-policy-v2",
    });
    const parent = await writer
      .from("response_drafts")
      .select("state, validation_version")
      .eq("id", original.id)
      .single();
    expect(parent.data).toEqual({
      state: "superseded",
      validation_version: "draft-policy-v1",
    });
  });

  it("saves new revisions under v2 and refuses forged v1 rows or approvals", async () => {
    expect(original.validationVersion).toBe("draft-policy-v2");
    const edited = dataOf(
      await reviewDraft(
        owner,
        { ...versionOf(original), action: "edit", text: safeEdit },
        mutations,
      ),
    );
    expect(edited).toMatchObject({
      revision: 2,
      validationVersion: "draft-policy-v2",
    });

    const row = await writer
      .from("response_drafts")
      .select("conversation_id, assessment_id, source_version")
      .eq("id", edited.id)
      .single();
    if (!row.data) throw new Error("Missing saved revision");
    const forgedDraft = await writer.from("response_drafts").insert({
      ...row.data,
      owner_id: owner.id,
      revision: 3,
      parent_id: edited.id,
      origin: "operator_edit",
      body: safeEdit,
      validation_version: "draft-policy-v1",
    });
    expect(forgedDraft.error?.code).toBe("23514");

    for (const validation_version of [null, "draft-policy-v1"]) {
      const forgedDecision = await writer.from("review_decisions").insert({
        owner_id: owner.id,
        draft_id: edited.id,
        outcome: "approved",
        review_attested: true,
        validation_version,
      });
      expect(forgedDecision.error?.code).toBe("23514");
    }
    const decisions = await writer
      .from("review_decisions")
      .select("id")
      .eq("owner_id", owner.id);
    expect(decisions.data).toEqual([]);
  });

  it("records the applied policy on an approval that only the owner can read", async () => {
    const other = await users.createOperator();
    const decision = dataOf(
      await reviewDraft(
        owner,
        { ...versionOf(original), action: "approve", reviewAttested: true },
        mutations,
      ),
    );
    if (!("outcome" in decision)) throw new Error("Expected review decision");
    await expect(
      owner.client
        .from("review_decisions")
        .select("outcome, validation_version")
        .eq("id", decision.id),
    ).resolves.toMatchObject({
      data: [{ outcome: "approved", validation_version: "draft-policy-v2" }],
    });
    await expect(
      other.client
        .from("review_decisions")
        .select("validation_version")
        .eq("id", decision.id),
    ).resolves.toMatchObject({ data: [] });
  });

  it("keeps a legacy v1 revision readable but applies v2 before approving it", async () => {
    markLegacy(original.id, legacyWording);
    await expect(
      getReview(owner.client, owner.id, original.id),
    ).resolves.toMatchObject({
      draft: {
        state: "pending",
        text: legacyWording,
        validationVersion: "draft-policy-v1",
      },
    });
    const approval = {
      ...versionOf(original),
      action: "approve",
      reviewAttested: true,
    };
    await expect(
      reviewDraft(owner, approval, mutations),
    ).resolves.toMatchObject({ ok: false, error: { code: "UNSAFE_DRAFT" } });

    const edited = dataOf(
      await reviewDraft(
        owner,
        { ...versionOf(original), action: "edit", text: safeEdit },
        mutations,
      ),
    );
    if (!("revision" in edited)) throw new Error("Expected saved revision");
    expect(edited).toMatchObject({
      revision: 2,
      validationVersion: "draft-policy-v2",
    });
    await expect(
      reviewDraft(
        owner,
        { ...approval, operationKey: randomUUID() },
        mutations,
      ),
    ).resolves.toMatchObject({ ok: false, error: { code: "CONFLICT" } });

    const rejected = dataOf(
      await reviewDraft(
        owner,
        { ...versionOf(edited), action: "reject", reason: "irrelevant" },
        mutations,
      ),
    );
    if (!("outcome" in rejected)) throw new Error("Expected review decision");
    const decisions = await writer
      .from("review_decisions")
      .select("draft_id, outcome, validation_version")
      .eq("owner_id", owner.id);
    expect(decisions.data).toEqual([
      { draft_id: edited.id, outcome: "rejected", validation_version: null },
    ]);
  });

  it("approves a legacy v1 revision whose wording passes v2 without rewriting its history", async () => {
    markLegacy(original.id);
    const decision = dataOf(
      await reviewDraft(
        owner,
        { ...versionOf(original), action: "approve", reviewAttested: true },
        mutations,
      ),
    );
    if (!("outcome" in decision)) throw new Error("Expected review decision");
    const saved = await writer
      .from("response_drafts")
      .select("state, validation_version")
      .eq("id", original.id)
      .single();
    expect(saved.data).toEqual({
      state: "approved",
      validation_version: "draft-policy-v1",
    });
    const stored = await writer
      .from("review_decisions")
      .select("validation_version")
      .eq("id", decision.id)
      .single();
    expect(stored.data).toEqual({ validation_version: "draft-policy-v2" });
  });
});

const draftCounts = (ownerId: string) =>
  queryLocalStack(
    "select (select count(*) from public.ai_executions where owner_id = '" +
      ownerId +
      "') executions, (select count(*) from public.response_drafts where owner_id = '" +
      ownerId +
      "') drafts, (select count(*) from public.audit_events where owner_id = '" +
      ownerId +
      "' and action like 'draft.%') events",
  )[0];

describe("L6 engine provenance through local Supabase", () => {
  let owner: Operator;
  let input: DraftRequest;
  let store: ReturnType<typeof draftStore>;

  beforeEach(async () => {
    owner = await users.createOperator();
    input = await eligible(owner, await search(owner));
    store = draftStore(owner.client, writer);
  });
  afterEach(users.cleanup);

  it("records fixture provenance on generated revisions and none on edits, read through owner queries", async () => {
    const generated = dataOf(
      await generateDraft(owner, input, { store, adapter: draftFixture }),
    );
    expect(generated).toMatchObject({ origin: "generated", engine: "fixture" });
    await expect(
      getReview(owner.client, owner.id, generated.id),
    ).resolves.toMatchObject({
      draft: { id: generated.id, engine: "fixture" },
    });
    const regenerated = dataOf(
      await regenerateDraft(
        owner,
        { ...versionOf(generated), runId: input.runId },
        { store, adapter: draftFixture },
      ),
    );
    expect(regenerated).toMatchObject({
      origin: "regenerated",
      engine: "fixture",
    });
    const edited = dataOf(
      await reviewDraft(
        owner,
        { ...versionOf(regenerated), action: "edit", text: safeEdit },
        reviewStore(owner.client, writer),
      ),
    );
    expect(edited).toMatchObject({ origin: "operator_edit", engine: null });
    const options = parseReviewOptions({ state: "superseded" });
    if (!options) throw new Error("Invalid review options");
    const superseded = await listDrafts(owner.client, owner.id, options);
    expect(superseded.items.map(({ engine }) => engine)).toEqual([
      "fixture",
      "fixture",
    ]);
    expect(
      queryLocalStack(
        "select origin, engine from public.response_drafts where owner_id = '" +
          owner.id +
          "' order by revision",
      ),
    ).toEqual([
      { origin: "generated", engine: "fixture" },
      { origin: "regenerated", engine: "fixture" },
      { origin: "operator_edit", engine: null },
    ]);
    expect(
      queryLocalStack(
        "select engine, model_id, prompt_version, reserved_microusd from public.ai_executions where owner_id = '" +
          owner.id +
          "'",
      ),
    ).toEqual(
      Array.from({ length: 2 }, () => ({
        engine: "fixture",
        model_id: "fixture-draft-v1",
        prompt_version: "draft-v1",
        reserved_microusd: 0,
      })),
    );
  });

  it("refuses a mocked model identity before recording any attempt, draft or audit event", async () => {
    const before = draftCounts(owner.id);
    const adapter = mockModelAdapter(() => {
      throw new Error("The mocked model must not run");
    });
    await expect(
      generateDraft(owner, input, { store, adapter }),
    ).resolves.toMatchObject({ ok: false, error: { code: "AI_DISABLED" } });
    expect(adapter.propose).not.toHaveBeenCalled();

    for (const identity of [
      {
        p_engine: "model",
        p_model_id: "test-mock-model",
        p_prompt_version: "draft-v1",
      },
      {
        p_engine: "model",
        p_model_id: "fixture-draft-v1",
        p_prompt_version: "draft-v1",
      },
      {
        p_engine: "fixture",
        p_model_id: "test-mock-model",
        p_prompt_version: "draft-v1",
      },
      {
        p_engine: "fixture",
        p_model_id: "fixture-draft-v1",
        p_prompt_version: "draft-v2",
      },
      {
        p_engine: "frontier",
        p_model_id: "fixture-draft-v1",
        p_prompt_version: "draft-v1",
      },
      // Near misses of the one approved identity (D-32).
      {
        p_engine: "fixture",
        p_model_id: "granite-4.2-3b-q4-k-m",
        p_prompt_version: "draft-v1",
      },
      {
        p_engine: "model",
        p_model_id: "granite-4.2-3b-q4-k-m",
        p_prompt_version: "draft-v2",
      },
      {
        p_engine: "model",
        p_model_id: "Granite-4.2-3b-q4-k-m",
        p_prompt_version: "draft-v1",
      },
      {
        p_engine: "model",
        p_model_id: "granite-4.2-3b-q8-0",
        p_prompt_version: "draft-v1",
      },
      {
        p_engine: "model",
        p_model_id: null as unknown as string,
        p_prompt_version: "draft-v1",
      },
    ]) {
      const reservation = await writer
        .rpc("reserve_draft_generation", {
          p_owner_id: owner.id,
          p_run_id: input.runId,
          p_conversation_id: input.conversationId,
          p_assessment_id: input.assessmentId,
          p_source_version: input.sourceVersion,
          p_operation_key: randomUUID(),
          p_request_id: randomUUID(),
          p_input_hash: "0".repeat(64),
          ...identity,
        })
        .single();
      expect(reservation.error).toBeNull();
      expect(reservation.data).toMatchObject({
        outcome: "AI_DISABLED",
        execution_id: null,
      });
    }
    expect(draftCounts(owner.id)).toEqual(before);

    // A fixture operation key cannot be replayed under another identity.
    const generated = dataOf(
      await generateDraft(owner, input, { store, adapter: draftFixture }),
    );
    await expect(
      generateDraft(owner, input, { store, adapter }),
    ).resolves.toMatchObject({ ok: false, error: { code: "AI_DISABLED" } });
    await expect(
      generateDraft(owner, input, { store, adapter: draftFixture }),
    ).resolves.toMatchObject({ ok: true, data: { id: generated.id } });
    expect(adapter.propose).not.toHaveBeenCalled();
  });

  it("refuses forged draft provenance and attempt rows without an explicit identity", async () => {
    const generated = dataOf(
      await generateDraft(owner, input, { store, adapter: draftFixture }),
    );
    const row = await writer
      .from("response_drafts")
      .select("conversation_id, assessment_id, source_version")
      .eq("id", generated.id)
      .single();
    if (!row.data) throw new Error("Missing saved revision");
    for (const [forged, check] of [
      [{ origin: "operator_edit", engine: "fixture" }, "engine"],
      [{ origin: "operator_edit", engine: "model" }, "engine"],
      [{ origin: "regenerated", engine: null }, "engine"],
      [{ origin: "regenerated", engine: "frontier" }, "engine"],
      // The approved model engine still needs its cited evidence.
      [{ origin: "regenerated", engine: "model" }, "evidence_provenance"],
    ] as const) {
      // A current policy version passes the insert trigger, so the named
      // check is the layer that refuses each row.
      const { error } = await writer.from("response_drafts").insert({
        ...row.data,
        ...forged,
        owner_id: owner.id,
        revision: 2,
        parent_id: generated.id,
        body: safeEdit,
        validation_version: "draft-policy-v2",
      });
      expect(error?.code).toBe("23514");
      expect(error?.message).toContain(`response_drafts_${check}_check`);
    }

    const identity = {
      engine: "fixture",
      model_id: "fixture-draft-v1",
      prompt_version: "draft-v1",
    };
    const attempt = {
      owner_id: owner.id,
      run_id: input.runId,
      conversation_id: input.conversationId,
      assessment_id: input.assessmentId,
      source_version: input.sourceVersion,
      operation_key: randomUUID(),
      request_id: randomUUID(),
      input_hash: "0".repeat(64),
      started_at: new Date().toISOString(),
      lease_expires_at: new Date(Date.now() + 12_000).toISOString(),
    };
    for (const column of ["engine", "model_id", "prompt_version"] as const) {
      const partial: Partial<typeof identity> = { ...identity };
      delete partial[column];
      const { error } = await writer
        .from("ai_executions")
        .insert({ ...attempt, ...partial } as typeof attempt & typeof identity);
      expect(error?.code).toBe("23502");
      expect(error?.message).toContain(`"${column}"`);
    }
    for (const forged of [
      { engine: "model" },
      { engine: "model", model_id: "test-mock-model" },
      { engine: "fixture", model_id: "granite-4.2-3b-q4-k-m" },
      { engine: "frontier", model_id: "granite-4.2-3b-q4-k-m" },
    ]) {
      const mocked = await writer
        .from("ai_executions")
        .insert({ ...attempt, ...identity, ...forged });
      expect(mocked.error?.code).toBe("23514");
      expect(mocked.error?.message).toContain("ai_executions_identity_check");
    }
    expect(draftCounts(owner.id)).toMatchObject({ executions: 1, drafts: 1 });
  });

  it("grants owners read-only access to provenance and the reservation to the service role only", () => {
    const reserve =
      "public.reserve_draft_generation(uuid, uuid, uuid, uuid, integer, uuid, uuid, text, text, text, text, uuid, integer)";
    expect(
      queryLocalStack(
        "select has_column_privilege('authenticated', 'public.response_drafts', 'engine', 'select') owner_select, " +
          "has_column_privilege('authenticated', 'public.response_drafts', 'engine', 'update') owner_update, " +
          "has_column_privilege('anon', 'public.response_drafts', 'engine', 'select') anon_select, " +
          "has_column_privilege('service_role', 'public.response_drafts', 'engine', 'update') service_update, " +
          "(select count(*) from pg_proc where proname = 'reserve_draft_generation' and pronamespace = 'public'::regnamespace) reserve_versions, " +
          `has_function_privilege('anon', '${reserve}', 'execute') anon_execute, ` +
          `has_function_privilege('authenticated', '${reserve}', 'execute') owner_execute, ` +
          `has_function_privilege('service_role', '${reserve}', 'execute') service_execute, ` +
          "(select bool_and(convalidated) from pg_constraint where conname = 'response_drafts_engine_check') engine_check_valid, " +
          "(select bool_and(convalidated) from pg_constraint where conname = 'ai_executions_identity_check') identity_check_valid, " +
          "(select count(*) from public.response_drafts where (origin = 'operator_edit') <> (engine is null)) unlabeled_rows",
      ),
    ).toEqual([
      {
        owner_select: true,
        owner_update: false,
        anon_select: false,
        service_update: false,
        reserve_versions: 1,
        anon_execute: false,
        owner_execute: false,
        service_execute: true,
        engine_check_valid: true,
        identity_check_valid: true,
        unlabeled_rows: 0,
      },
    ]);
  });
});

describe("L6 evidence references through local Supabase", () => {
  let owner: Operator;
  let input: DraftRequest;
  let store: ReturnType<typeof draftStore>;

  beforeEach(async () => {
    owner = await users.createOperator();
    input = await eligible(owner, await search(owner));
    store = draftStore(owner.client, writer);
  });
  afterEach(users.cleanup);

  const refsOf = (ownerId: string) =>
    queryLocalStack(
      "select origin, evidence_refs from public.response_drafts where owner_id = '" +
        ownerId +
        "' order by revision",
    );

  it("records cited evidence positions on generated and regenerated revisions, none on edits, read only by the owner", async () => {
    const generated = dataOf(
      await generateDraft(owner, input, { store, adapter: draftFixture }),
    );
    expect(generated.evidenceRefs).toEqual([0]);
    await expect(
      getReview(owner.client, owner.id, generated.id),
    ).resolves.toMatchObject({ draft: { evidenceRefs: [0] } });

    const other = await users.createOperator();
    await expect(
      getReview(other.client, other.id, generated.id),
    ).resolves.toBeNull();
    const foreign = await other.client
      .from("response_drafts")
      .select("evidence_refs")
      .eq("id", generated.id);
    expect(foreign.error).toBeNull();
    expect(foreign.data).toEqual([]);

    const regenerated = dataOf(
      await regenerateDraft(
        owner,
        { ...versionOf(generated), runId: input.runId },
        { store, adapter: draftFixture },
      ),
    );
    expect(regenerated.evidenceRefs).toEqual([0]);
    const edited = dataOf(
      await reviewDraft(
        owner,
        { ...versionOf(regenerated), action: "edit", text: safeEdit },
        reviewStore(owner.client, writer),
      ),
    );
    expect(edited).toMatchObject({
      origin: "operator_edit",
      evidenceRefs: null,
    });
    expect(refsOf(owner.id)).toEqual([
      { origin: "generated", evidence_refs: [0] },
      { origin: "regenerated", evidence_refs: [0] },
      { origin: "operator_edit", evidence_refs: null },
    ]);
  });

  it("approves a reloaded revision from its references and keeps legacy fixture revisions approvable", async () => {
    const generated = dataOf(
      await generateDraft(owner, input, { store, adapter: draftFixture }),
    );
    // A revision saved before references existed: no reference is inferred.
    executeLocalSql(
      "update public.response_drafts set evidence_refs = null where id = '" +
        generated.id +
        "'",
    );
    const reloaded = await getReview(owner.client, owner.id, generated.id);
    expect(reloaded?.draft.evidenceRefs).toBeNull();
    await expect(
      reviewDraft(
        owner,
        { ...versionOf(generated), action: "approve", reviewAttested: true },
        reviewStore(owner.client, writer),
      ),
    ).resolves.toMatchObject({ ok: true, data: { outcome: "approved" } });
  });

  it("refuses missing, malformed, duplicate or unresolvable references at completion", async () => {
    const [{ ranges }] = queryLocalStack(
      "select jsonb_array_length(evidence) ranges from public.assessments where id = '" +
        input.assessmentId +
        "'",
    ) as [{ ranges: number }];
    expect(ranges).toBeGreaterThan(0);
    expect(ranges).toBeLessThan(3);
    const reserved = await store.reserve({
      ownerId: owner.id,
      request: input,
      requestId: randomUUID(),
      inputHash: "0".repeat(64),
      identity: fixtureDraftIdentity,
    });
    if (!("executionId" in reserved)) throw new Error("Expected a reservation");
    const finish = (args: Record<string, unknown>) =>
      writer
        .rpc("finish_draft_generation", {
          p_owner_id: owner.id,
          p_execution_id: reserved.executionId,
          ...args,
        })
        .single();
    for (const args of [
      { p_body: safeEdit },
      { p_body: safeEdit, p_evidence_refs: [] },
      { p_body: safeEdit, p_evidence_refs: [0, 0] },
      { p_body: safeEdit, p_evidence_refs: [3] },
      { p_body: safeEdit, p_evidence_refs: [-1] },
      { p_body: safeEdit, p_evidence_refs: [0, 1, 2, 0] },
      { p_error_code: "AI_FAILED", p_evidence_refs: [0] },
    ]) {
      const result = await finish(args);
      expect(result.error).toBeNull();
      expect(result.data).toMatchObject({
        outcome: "INVALID_INPUT",
        draft_id: null,
      });
    }
    const unresolved = await finish({
      p_body: safeEdit,
      p_evidence_refs: [ranges],
    });
    expect(unresolved.data).toMatchObject({
      outcome: "INVALID_OUTPUT",
      draft_id: null,
    });
    expect(refsOf(owner.id)).toEqual([]);
    expect(
      queryLocalStack(
        "select status, error_code from public.ai_executions where id = '" +
          reserved.executionId +
          "'",
      ),
    ).toEqual([{ status: "failed", error_code: "INVALID_OUTPUT" }]);
  });

  it("refuses forged references on edits and malformed reference arrays in stored rows", async () => {
    const generated = dataOf(
      await generateDraft(owner, input, { store, adapter: draftFixture }),
    );
    const row = await writer
      .from("response_drafts")
      .select("conversation_id, assessment_id, source_version")
      .eq("id", generated.id)
      .single();
    if (!row.data) throw new Error("Missing saved revision");
    for (const [forged, constraint] of [
      [
        { origin: "operator_edit", engine: null, evidence_refs: [0] },
        "response_drafts_evidence_provenance_check",
      ],
      [
        { origin: "regenerated", engine: "fixture", evidence_refs: [0, 0] },
        "response_drafts_evidence_refs_check",
      ],
      [
        { origin: "regenerated", engine: "fixture", evidence_refs: [3] },
        "response_drafts_evidence_refs_check",
      ],
      [
        { origin: "regenerated", engine: "fixture", evidence_refs: [] },
        "response_drafts_evidence_refs_check",
      ],
    ] as const) {
      const { error } = await writer.from("response_drafts").insert({
        ...row.data,
        ...forged,
        evidence_refs: [...forged.evidence_refs],
        owner_id: owner.id,
        revision: 2,
        parent_id: generated.id,
        body: safeEdit,
        validation_version: "draft-policy-v2",
      });
      expect(error?.code).toBe("23514");
      expect(error?.message).toContain(constraint);
    }
    expect(refsOf(owner.id)).toEqual([
      { origin: "generated", evidence_refs: [0] },
    ]);
  });

  it("grants owners read-only access to references and completion to the service role only", () => {
    const finish =
      "public.finish_draft_generation(uuid, uuid, text, text, smallint[])";
    expect(
      queryLocalStack(
        "select has_column_privilege('authenticated', 'public.response_drafts', 'evidence_refs', 'select') owner_select, " +
          "has_column_privilege('authenticated', 'public.response_drafts', 'evidence_refs', 'update') owner_update, " +
          "has_column_privilege('anon', 'public.response_drafts', 'evidence_refs', 'select') anon_select, " +
          "has_column_privilege('service_role', 'public.response_drafts', 'evidence_refs', 'update') service_update, " +
          "(select count(*) from pg_proc where proname = 'finish_draft_generation' and pronamespace = 'public'::regnamespace) finish_versions, " +
          `has_function_privilege('anon', '${finish}', 'execute') anon_execute, ` +
          `has_function_privilege('authenticated', '${finish}', 'execute') owner_execute, ` +
          `has_function_privilege('service_role', '${finish}', 'execute') service_execute, ` +
          "(select bool_and(convalidated) from pg_constraint where conname in ('response_drafts_evidence_refs_check', 'response_drafts_evidence_provenance_check')) checks_valid, " +
          "(select count(*) from pg_constraint where conname in ('response_drafts_evidence_refs_check', 'response_drafts_evidence_provenance_check')) checks",
      ),
    ).toEqual([
      {
        owner_select: true,
        owner_update: false,
        anon_select: false,
        service_update: false,
        finish_versions: 1,
        anon_execute: false,
        owner_execute: false,
        service_execute: true,
        checks_valid: true,
        checks: 2,
      },
    ]);
  });
});

describe("D-32 approved local model identity through local Supabase", () => {
  // The real local adapter with a stub transport: no runtime, weights or
  // inference are involved, so CI needs no model. Genuine inference is
  // verified separately on the developer machine.
  const question =
    "What questions should I ask when comparing term and whole life insurance?";
  const wording =
    "When comparing term and whole life cover, it can help to ask how long each one is designed to last and what changes when that period ends. Which part would you like to understand first?";
  const stub = (content: unknown) =>
    createLocalModelDraft(async () =>
      Response.json({
        choices: [
          {
            finish_reason: "stop",
            index: 0,
            message: { role: "assistant", content: JSON.stringify(content) },
          },
        ],
        created: 1_796_632_793,
        model: "granite-4.2-3b-q4-k-m",
        object: "chat.completion",
        usage: { completion_tokens: 52, prompt_tokens: 420, total_tokens: 472 },
        id: "chatcmpl-test",
      }),
    );
  const drafting = stub({
    status: "draft",
    text: wording,
    evidenceQuotes: [question],
    abstainReason: null,
  });
  let owner: Operator;
  let input: DraftRequest;
  let store: ReturnType<typeof draftStore>;

  beforeEach(async () => {
    owner = await users.createOperator();
    input = await eligible(owner, await search(owner));
    store = draftStore(owner.client, writer);
  });
  afterEach(users.cleanup);

  it("records the approved identity, cited evidence and zero spend, then approves the exact revision", async () => {
    const generated = dataOf(
      await generateDraft(owner, input, { store, adapter: drafting }),
    );
    expect(generated).toMatchObject({
      origin: "generated",
      engine: "model",
      evidenceRefs: [0],
      text: wording,
    });
    const regenerated = dataOf(
      await regenerateDraft(
        owner,
        { ...versionOf(generated), runId: input.runId },
        { store, adapter: drafting },
      ),
    );
    expect(regenerated).toMatchObject({
      origin: "regenerated",
      engine: "model",
      evidenceRefs: [0],
      parentId: generated.id,
    });
    await expect(
      getReview(owner.client, owner.id, regenerated.id),
    ).resolves.toMatchObject({
      draft: { id: regenerated.id, engine: "model", evidenceRefs: [0] },
    });
    const approved = await reviewDraft(
      owner,
      {
        ...versionOf(regenerated),
        action: "approve",
        reviewAttested: true,
      },
      reviewStore(owner.client, writer),
    );
    expect(approved).toMatchObject({ ok: true });
    expect(
      queryLocalStack(
        "select engine, model_id, prompt_version, reserved_microusd, status, latency_ms is not null as timed from public.ai_executions where owner_id = '" +
          owner.id +
          "' order by started_at",
      ),
    ).toEqual(
      Array.from({ length: 2 }, () => ({
        engine: "model",
        model_id: "granite-4.2-3b-q4-k-m",
        prompt_version: "draft-v1",
        reserved_microusd: 0,
        status: "succeeded",
        timed: true,
      })),
    );
    expect(
      queryLocalStack(
        "select origin, engine, evidence_refs, state from public.response_drafts where owner_id = '" +
          owner.id +
          "' order by revision",
      ),
    ).toEqual([
      {
        origin: "generated",
        engine: "model",
        evidence_refs: [0],
        state: "superseded",
      },
      {
        origin: "regenerated",
        engine: "model",
        evidence_refs: [0],
        state: "approved",
      },
    ]);
  });

  it("records invalid and unsafe model output as failures without a revision", async () => {
    for (const [content, code] of [
      [
        {
          status: "draft",
          text: wording,
          evidenceQuotes: ["A quote nobody wrote."],
          abstainReason: null,
        },
        "INVALID_OUTPUT",
      ],
      [
        {
          status: "draft",
          text: "Term cover is cheaper, so you should buy it now before prices rise. Message me for a quote today.",
          evidenceQuotes: [question],
          abstainReason: null,
        },
        "UNSAFE_DRAFT",
      ],
      [
        {
          status: "abstain",
          text: null,
          evidenceQuotes: [],
          abstainReason: "uncertain",
        },
        "AI_FAILED",
      ],
    ] as const) {
      await expect(
        generateDraft(
          owner,
          { ...input, operationKey: randomUUID() },
          { store, adapter: stub(content) },
        ),
      ).resolves.toMatchObject({ ok: false, error: { code } });
    }
    expect(
      queryLocalStack(
        "select engine, model_id, status, error_code from public.ai_executions where owner_id = '" +
          owner.id +
          "' order by started_at",
      ),
    ).toEqual(
      ["INVALID_OUTPUT", "UNSAFE_DRAFT", "AI_FAILED"].map((error_code) => ({
        engine: "model",
        model_id: "granite-4.2-3b-q4-k-m",
        status: "failed",
        error_code,
      })),
    );
    expect(draftCounts(owner.id)).toMatchObject({ drafts: 0 });
  });

  it("applies the six-per-run cap to local model attempts", async () => {
    const abstaining = stub({
      status: "abstain",
      text: null,
      evidenceQuotes: [],
      abstainReason: "uncertain",
    });
    for (let attempt = 0; attempt < 6; attempt++)
      await expect(
        generateDraft(
          owner,
          { ...input, operationKey: randomUUID() },
          { store, adapter: abstaining },
        ),
      ).resolves.toMatchObject({ ok: false, error: { code: "AI_FAILED" } });
    await expect(
      generateDraft(
        owner,
        { ...input, operationKey: randomUUID() },
        { store, adapter: drafting },
      ),
    ).resolves.toMatchObject({ ok: false, error: { code: "RATE_LIMITED" } });
    expect(
      queryLocalStack(
        "select count(*) as attempts from public.ai_executions where owner_id = '" +
          owner.id +
          "' and engine = 'model'",
      ),
    ).toEqual([{ attempts: 6 }]);
  });
});

describe("D-47 life-event drafts through local Supabase", () => {
  afterEach(users.cleanup);

  async function lifeEvent(operator: Operator, query: string, id: string) {
    const run = await startDiscovery(
      operator,
      { provider: "synthetic", query, operationKey: randomUUID() },
      {
        store: discoveryStore(operator.client, writer),
        providers: { synthetic: syntheticProvider },
      },
    );
    if (!run.ok) throw new Error(run.error.code);
    const sources = await listMemberships(
      operator.client,
      operator.id,
      run.data.id,
    );
    const source = sources.find(
      ({ conversation }) => conversation.source.externalId === id,
    )?.conversation;
    if (!source) throw new Error("Missing synthetic fixture");
    const request = {
      runId: run.data.id,
      conversationId: source.id,
      sourceVersion: source.version,
      operationKey: randomUUID(),
    };
    return assessConversation(operator, request, {
      store: assessmentStore(operator.client, writer),
      adapter: assessFixture,
    }).then((result) => ({ request, result }));
  }

  it("records an eligible life event and an opener under opener-v1", async () => {
    const operator = await users.createOperator();
    const { request, result } = await lifeEvent(
      operator,
      "#NewBaby",
      "fixture-new-baby",
    );
    expect(result).toMatchObject({
      ok: true,
      data: {
        policyVersion: "eligibility-v2",
        intent: "life_event",
        eligibility: "eligible",
        reasonCodes: ["life_event_signal"],
      },
    });
    if (!result.ok) return;
    const draft = await generateDraft(
      operator,
      { ...request, assessmentId: result.data.id, operationKey: randomUUID() },
      {
        store: draftStore(operator.client, writer),
        adapter: draftFixture,
      },
    );
    expect(draft).toMatchObject({
      ok: true,
      data: {
        state: "pending",
        text: "Congratulations on the new arrival! The first weeks are such a whirlwind. How are things going so far?",
      },
    });
    const executions = await writer
      .from("ai_executions")
      .select("policy_version, prompt_version, status")
      .eq("owner_id", operator.id);
    expect(executions.data).toEqual([
      {
        policy_version: "eligibility-v2",
        prompt_version: "opener-v1",
        status: "succeeded",
      },
    ]);
  });

  it("keeps someone else's event view-only and excludes grief", async () => {
    const operator = await users.createOperator();
    await expect(
      lifeEvent(operator, "#NewBaby", "fixture-sister-baby"),
    ).resolves.toMatchObject({
      result: {
        ok: true,
        data: { eligibility: "view_only", reasonCodes: ["life_event_only"] },
      },
    });
    await expect(
      lifeEvent(operator, "#LifeEvents", "fixture-lost-parent"),
    ).resolves.toMatchObject({
      result: {
        ok: true,
        data: { eligibility: "excluded", reasonCodes: ["vulnerable_context"] },
      },
    });
  });

  it("refuses a life event stored with the question reason, and an unknown prompt", async () => {
    const operator = await users.createOperator();
    const { request, result } = await lifeEvent(
      operator,
      "#FirstHome",
      "fixture-first-house",
    );
    if (!result.ok) throw new Error(result.error.code);
    // The eligible rule pairs each intent with its own reason.
    expect(() =>
      executeLocalSql(
        "update public.assessments set reason_codes = array['explicit_request'] where id = '" +
          result.data.id +
          "'",
      ),
    ).toThrow();
    const reserved = await writer
      .rpc("reserve_draft_generation", {
        p_owner_id: operator.id,
        p_run_id: request.runId,
        p_conversation_id: request.conversationId,
        p_assessment_id: result.data.id,
        p_source_version: request.sourceVersion,
        p_operation_key: randomUUID(),
        p_request_id: randomUUID(),
        p_input_hash: "c".repeat(64),
        p_engine: "fixture",
        p_model_id: "fixture-draft-v1",
        p_prompt_version: "opener-v2",
      })
      .single();
    expect(reserved.data).toMatchObject({ outcome: "AI_DISABLED" });
  });
});
