import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type {
  AssessmentAdapter,
  AssessmentRequest,
} from "../../src/domain/assessment";
import type { SearchProvider } from "../../src/domain/provider";
import { assessConversation } from "../../src/features/assessment/assess-conversation";
import { startDiscovery } from "../../src/features/discovery/start-discovery";
import { assessFixture } from "../../src/server/ai/fixture-assessment";
import { assessmentStore } from "../../src/server/persistence/assessment";
import {
  discoveryStore,
  listMemberships,
} from "../../src/server/persistence/discovery";
import { syntheticProvider } from "../../src/server/providers/synthetic";
import { localOperators, type Operator } from "./local-operators";

vi.mock("server-only", () => ({}));

const users = localOperators();
const { writer } = users;

async function search(
  operator: Operator,
  provider: SearchProvider = syntheticProvider,
  query = "term #lifeinsurance",
) {
  const store = discoveryStore(operator.client, writer);
  const run = await startDiscovery(
    operator,
    { query, provider: "synthetic", operationKey: randomUUID() },
    { store, providers: { synthetic: provider } },
  );
  if (!run.ok) throw new Error(run.error.code);
  const memberships = await listMemberships(
    operator.client,
    operator.id,
    run.data.id,
  );
  return { runId: run.data.id, memberships };
}

const changedSource: SearchProvider = {
  key: "synthetic",
  async searchPage() {
    return {
      records: [
        {
          externalId: "fixture-term-comparison",
          sourceUrl: null,
          language: "en",
          postedAt: null,
          text: "I’m grieving a recent bereavement and have a life insurance question.",
          tags: ["lifeinsurance"],
        },
      ],
    };
  },
};

describe("P2-03 assessments through local Supabase", () => {
  let operator: Operator;
  let request: AssessmentRequest;

  beforeEach(async () => {
    operator = await users.createOperator();
    const { runId, memberships } = await search(operator);
    const source = memberships[0].conversation;
    request = {
      runId,
      conversationId: source.id,
      sourceVersion: source.version,
      operationKey: randomUUID(),
    };
  });
  afterEach(users.cleanup);

  it("persists the owned decision, replays once, and denies forged or unowned requests", async () => {
    const other = await users.createOperator();
    const adapter = vi.fn(assessFixture);
    const store = assessmentStore(operator.client, writer);
    const result = await assessConversation(operator, request, {
      store,
      adapter,
    });
    expect(result).toMatchObject({
      ok: true,
      data: {
        eligibility: "eligible",
        sourceVersion: 1,
        reasonCodes: ["explicit_request"],
      },
    });
    if (!result.ok) throw new Error(result.error.code);
    expect(
      await assessConversation(operator, request, { store, adapter }),
    ).toEqual(result);
    expect(adapter).toHaveBeenCalledTimes(1);
    const sources = await listMemberships(
      operator.client,
      operator.id,
      request.runId,
    );
    expect(sources[0].assessment).toEqual(result.data);
    expect(sources[0].conversation.eligibility).toBe("eligible");

    await expect(
      assessConversation(
        operator,
        { ...request, conversationId: sources[1].conversation.id },
        { store, adapter },
      ),
    ).resolves.toMatchObject({ ok: false, error: { code: "CONFLICT" } });
    await expect(
      assessConversation(
        operator,
        { ...request, ownerId: other.id },
        { store, adapter },
      ),
    ).resolves.toMatchObject({ ok: false, error: { code: "INVALID_INPUT" } });
    await expect(
      assessConversation(
        operator,
        { ...request, sourceVersion: 99 },
        { store, adapter },
      ),
    ).resolves.toMatchObject({ ok: false, error: { code: "STALE_SOURCE" } });
    const unownedAdapter = vi.fn(assessFixture);
    await expect(
      assessConversation(other, request, {
        store: assessmentStore(other.client, writer),
        adapter: unownedAdapter,
      }),
    ).resolves.toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
    await expect(
      assessConversation(null, request, { store, adapter: unownedAdapter }),
    ).resolves.toMatchObject({ ok: false, error: { code: "UNAUTHENTICATED" } });
    expect(unownedAdapter).not.toHaveBeenCalled();

    const unrelatedRun = await search(
      operator,
      syntheticProvider,
      "phone repair",
    );
    await expect(
      assessConversation(
        operator,
        { ...request, runId: unrelatedRun.runId },
        { store, adapter: unownedAdapter },
      ),
    ).resolves.toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
    expect(unownedAdapter).not.toHaveBeenCalled();

    const ownedRows = await operator.client.from("assessments").select("id");
    expect(ownedRows.data).toEqual([{ id: result.data.id }]);
    expect(
      (
        await other.client
          .from("assessments")
          .select("id")
          .eq("id", result.data.id)
      ).data,
    ).toEqual([]);
    expect(
      (await users.anonymous().from("assessments").select("id")).error,
    ).not.toBeNull();
    expect(
      (
        await operator.client
          .from("assessments")
          .update({ eligibility: "excluded" })
          .eq("id", result.data.id)
      ).error,
    ).not.toBeNull();
    const denied = await assessmentStore(other.client, other.client)
      .record({
        ownerId: operator.id,
        request,
        decision: result.data,
        requestId: randomUUID(),
        inputHash: "a".repeat(64),
      })
      .catch((error: unknown) => error);
    expect(denied).toEqual(new Error("Could not record assessment"));
    const receipt = await operator.client
      .from("audit_events")
      .select("action, to_state, reason_code")
      .eq("entity_id", result.data.id);
    expect(receipt.data).toEqual([
      {
        action: "assessment.recorded",
        to_state: "eligible",
        reason_code: "explicit_request",
      },
    ]);
  });

  it("scrubs an obsolete assessment and blocks stale or expired sources", async () => {
    const store = assessmentStore(operator.client, writer);
    const previous = await assessConversation(operator, request, {
      store,
      adapter: assessFixture,
    });
    if (!previous.ok) throw new Error(previous.error.code);
    await search(operator, changedSource);

    const current = (
      await listMemberships(operator.client, operator.id, request.runId)
    )[0];
    expect(current.assessment).toBeNull();
    expect(current.conversation).toMatchObject({
      version: 2,
      seenVersion: 1,
      eligibility: "unassessed",
    });
    expect(
      (
        await writer
          .from("assessments")
          .select("evidence")
          .eq("id", previous.data.id)
          .single()
      ).data,
    ).toEqual({ evidence: [] });
    expect(
      (
        await operator.client
          .from("assessments")
          .select("id")
          .eq("id", previous.data.id)
      ).data,
    ).toEqual([]);

    const adapter = vi.fn(assessFixture);
    await expect(
      assessConversation(operator, request, { store, adapter }),
    ).resolves.toMatchObject({ ok: false, error: { code: "STALE_SOURCE" } });
    const refreshed = {
      ...request,
      operationKey: randomUUID(),
      sourceVersion: 2,
    };
    await expect(
      assessConversation(operator, refreshed, { store, adapter }),
    ).resolves.toMatchObject({
      ok: true,
      data: {
        eligibility: "excluded",
        sourceVersion: 2,
        reasonCodes: ["vulnerable_context"],
        evidence: [],
      },
    });
    expect(adapter).not.toHaveBeenCalled();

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
      .eq("id", request.conversationId);
    expect(expired.error).toBeNull();
    expect(
      (await operator.client.from("assessments").select("id")).data,
    ).toEqual([]);
    await expect(
      assessConversation(operator, refreshed, { store, adapter }),
    ).resolves.toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
  });

  it("writes nothing for fabricated evidence or a concurrent source change", async () => {
    const store = assessmentStore(operator.client, writer);
    const invented: AssessmentAdapter = () => ({
      relevance: "relevant",
      intent: "explicit_question",
      flags: [],
      evidenceQuotes: ["Invented life insurance question?"],
    });
    await expect(
      assessConversation(operator, request, { store, adapter: invented }),
    ).resolves.toMatchObject({ ok: false, error: { code: "INVALID_OUTPUT" } });
    const changedDuringEvaluation: AssessmentAdapter = async (input) => {
      const result = assessFixture(input);
      await search(operator, changedSource);
      return result;
    };
    await expect(
      assessConversation(operator, request, {
        store,
        adapter: changedDuringEvaluation,
      }),
    ).resolves.toMatchObject({ ok: false, error: { code: "STALE_SOURCE" } });
    expect(
      (await operator.client.from("assessments").select("id")).data,
    ).toEqual([]);
    expect(
      (
        await operator.client
          .from("audit_events")
          .select("id")
          .eq("action", "assessment.recorded")
      ).data,
    ).toEqual([]);
  });

  it("commits one decision when two assessment submissions overlap", async () => {
    const deps = {
      store: assessmentStore(operator.client, writer),
      adapter: assessFixture,
    };
    const results = await Promise.all([
      assessConversation(operator, request, deps),
      assessConversation(operator, request, deps),
    ]);
    expect(results[0]).toMatchObject({
      ok: true,
      data: { eligibility: "eligible" },
    });
    expect(results[1]).toEqual(results[0]);
    expect(
      (await operator.client.from("assessments").select("id")).data,
    ).toHaveLength(1);
    expect(
      (
        await operator.client
          .from("audit_events")
          .select("id")
          .eq("action", "assessment.recorded")
      ).data,
    ).toHaveLength(1);
  });
});
