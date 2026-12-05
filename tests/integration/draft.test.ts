import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DraftRequest } from "../../src/domain/draft";
import type { SearchProvider } from "../../src/domain/provider";
import { assessConversation } from "../../src/features/assessment/assess-conversation";
import { startDiscovery } from "../../src/features/discovery/start-discovery";
import { generateDraft } from "../../src/features/review/generate-draft";
import { parseReviewOptions } from "../../src/features/review/read-options";
import { assessFixture } from "../../src/server/ai/fixture-assessment";
import { draftFixture } from "../../src/server/ai/fixture-draft";
import { assessmentStore } from "../../src/server/persistence/assessment";
import {
  discoveryStore,
  listMemberships,
} from "../../src/server/persistence/discovery";
import {
  draftStore,
  getReview,
  listDrafts,
} from "../../src/server/persistence/draft";
import { syntheticProvider } from "../../src/server/providers/synthetic";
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
    ({ conversation }) => conversation.source.fixtureId === fixtureId,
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
    const adapter = vi.fn(draftFixture);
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
    expect(adapter).toHaveBeenCalledTimes(1);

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
        })
      ).error,
    ).not.toBeNull();
    await expect(
      generateDraft(other, input, {
        store: draftStore(other.client, writer),
        adapter,
      }),
    ).resolves.toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
    expect(adapter).toHaveBeenCalledTimes(1);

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
    const invalid = vi.fn(() => ({ unexpected: true }));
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
    expect(invalid).toHaveBeenCalledTimes(1);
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
    expect(invalid).toHaveBeenCalledTimes(1);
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
    const adapter = vi.fn(async (...args: Parameters<typeof draftFixture>) => {
      entered();
      await gate;
      return draftFixture(...args);
    });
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
      expect(adapter).toHaveBeenCalledTimes(1);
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
    await expect(
      store.finish({
        ownerId: operator.id,
        executionId: abandoned.data.id,
        output: { text: result.data.text },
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
    const adapter = vi.fn(() => ({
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
    expect(adapter).toHaveBeenCalledTimes(20);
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
