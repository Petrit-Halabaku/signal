import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ProviderFailure,
  type SearchProvider,
  type SourceRecord,
} from "../../src/domain/provider";
import {
  pageResults,
  parseAuditOptions,
  parseHistoryOptions,
  parseResultOptions,
} from "../../src/features/discovery/read-options";
import { startDiscovery } from "../../src/features/discovery/start-discovery";
import { listAudit } from "../../src/server/persistence/audit";
import { healthResponse } from "../../src/features/operations";
import { probeReadiness } from "../../src/server/persistence/readiness";
import {
  discoveryStore,
  listMemberships,
  listRuns,
} from "../../src/server/persistence/discovery";
import { syntheticProvider } from "../../src/server/providers/synthetic";
import { localOperators, type Operator } from "./local-operators";

vi.mock("server-only", () => ({}));

const { writer, anonymous, createOperator, cleanup } = localOperators();
const providers = { synthetic: syntheticProvider };
const createInput = (query = "term #lifeinsurance") => ({
  provider: "synthetic",
  operationKey: randomUUID(),
  query,
});

const rework: SourceRecord = {
  externalId: "fixture-term-comparison",
  sourceUrl: null,
  text: "What are the differences between term and whole life insurance?",
  postedAt: "2026-11-24T12:00:00Z",
  language: "en",
  tags: ["lifeinsurance"],
};

describe("local Supabase discovery workflow", () => {
  let operator: Operator;

  const storeFor = (owner: Operator) => discoveryStore(owner.client, writer);

  beforeEach(async () => {
    operator = await createOperator();
  });

  afterEach(cleanup);

  it("pages tied audit timestamps by id and isolates both history reads", async () => {
    const other = await createOperator();
    const options = parseAuditOptions({ limit: "1" })!;
    expect(
      (await listAudit(operator.client, operator.id, options)).items,
    ).toEqual([]);
    const run = await startDiscovery(operator, createInput(), {
      store: storeFor(operator),
      providers,
    });
    if (!run.ok) throw new Error(run.error.code);
    const entityId = run.data.id;
    const now = new Date(Date.now() + 1_000).toISOString();
    const ids = [randomUUID(), randomUUID()].sort().reverse();
    const seeded = await writer.from("audit_events").insert(
      ids.map((id) => ({
        id,
        owner_id: operator.id,
        entity_id: entityId,
        entity_kind: "discovery_run",
        action: "discovery.finished",
        to_state: "succeeded",
        request_id: randomUUID(),
        created_at: now,
      })),
    );
    expect(seeded.error).toBeNull();
    const first = await listAudit(
      operator.client,
      operator.id,
      parseAuditOptions({ entityId, limit: "1" })!,
    );
    const second = await listAudit(
      operator.client,
      operator.id,
      parseAuditOptions({ entityId, limit: "1", cursor: first.nextCursor })!,
    );
    expect([first.items[0].id, second.items[0].id]).toEqual(ids);
    expect(Object.keys(first.items[0]).sort()).toEqual([
      "action",
      "at",
      "entityId",
      "entityKind",
      "id",
      "nextState",
      "previousState",
      "reason",
      "requestId",
    ]);
    expect((await listAudit(other.client, operator.id, options)).items).toEqual(
      [],
    );
    expect(
      (await listRuns(other.client, operator.id, parseHistoryOptions({})!))
        .items,
    ).toEqual([]);
    expect(
      (await anonymous().from("audit_events").select("id")).error,
    ).not.toBeNull();
  });

  it("probes the local database without a session and degrades without leaking a failed endpoint", async () => {
    await expect(probeReadiness()).resolves.toBe(true);
    const direct = await anonymous().rpc("readiness_probe");
    expect(direct.data).toBe(true);
    vi.stubEnv("SUPABASE_URL", "http://127.0.0.1:64626");
    try {
      const response = await healthResponse(probeReadiness);
      expect(response.status).toBe(503);
      expect(await response.text()).toBe('{"status":"degraded"}');
      expect(response.headers.get("cache-control")).toBe("no-store");
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("persists one owned receipt, denies anonymous and cross-owner access, and rejects forged or disabled requests", async () => {
    const store = storeFor(operator);
    const other = await createOperator();
    const searchPage = vi.fn(syntheticProvider.searchPage);
    const adapters = {
      store,
      providers: { synthetic: { ...syntheticProvider, searchPage } },
    };
    const input = createInput();

    await expect(startDiscovery(null, input, adapters)).resolves.toMatchObject({
      ok: false,
      error: { code: "UNAUTHENTICATED" },
    });
    await expect(
      startDiscovery(operator, { ...input, query: "@someone" }, adapters),
    ).resolves.toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", field: "query" },
    });
    await expect(
      startDiscovery(operator, { ...input, ownerId: other.id }, adapters),
    ).resolves.toMatchObject({ ok: false, error: { code: "INVALID_INPUT" } });
    await expect(
      startDiscovery(operator, { ...input, provider: "bluesky" }, adapters),
    ).resolves.toMatchObject({
      ok: false,
      error: { code: "PROVIDER_DISABLED" },
    });
    expect(searchPage).not.toHaveBeenCalled();
    expect(
      (await operator.client.from("discovery_runs").select("id")).data,
    ).toEqual([]);

    const first = await startDiscovery(operator, input, adapters);
    expect(first).toMatchObject({
      ok: true,
      data: { status: "succeeded", resultCount: 3 },
    });
    if (!first.ok) throw new Error(first.error.code);
    const runId = first.data.id;
    await expect(
      startDiscovery(
        operator,
        { ...input, query: " Term  #LifeInsurance " },
        adapters,
      ),
    ).resolves.toEqual(first);
    const info = vi.spyOn(console, "info");
    try {
      const conflict = await startDiscovery(
        operator,
        { ...input, query: "whole" },
        adapters,
      );
      if (conflict.ok) throw new Error("Expected a reused-key conflict");
      expect(conflict.error).toEqual({
        code: "CONFLICT",
        message:
          "This submission was already used. Open a new search and try again.",
        requestId: expect.any(String),
        retryAfterSeconds: undefined,
      });
      expect(info).toHaveBeenCalledExactlyOnceWith(
        JSON.stringify({
          action: "discovery.rejected",
          code: "CONFLICT",
          requestId: conflict.error.requestId,
        }),
      );
    } finally {
      info.mockRestore();
    }
    expect(searchPage).toHaveBeenCalledTimes(2);
    expect(
      (await operator.client.from("discovery_runs").select("id")).data,
    ).toEqual([{ id: runId }]);
    expect(
      (
        await operator.client
          .from("audit_events")
          .select("action")
          .eq("entity_id", runId)
          .order("created_at")
      ).data,
    ).toEqual([
      { action: "discovery.started" },
      { action: "discovery.finished" },
    ]);
    expect(
      (await other.client.from("discovery_runs").select("id").eq("id", runId))
        .data,
    ).toEqual([]);
    expect(
      (
        await other.client
          .from("run_results")
          .select("conversation_id")
          .eq("run_id", runId)
      ).data,
    ).toEqual([]);
    expect(
      (await other.client.from("conversations").select("id")).data,
    ).toEqual([]);
    expect(
      (
        await other.client
          .from("audit_events")
          .select("id")
          .eq("entity_id", runId)
      ).data,
    ).toEqual([]);
    const anon = anonymous();
    expect(
      (await anon.from("discovery_runs").select("id").eq("id", runId)).error,
    ).not.toBeNull();
    expect(
      (
        await operator.client
          .from("discovery_runs")
          .select("input_hash")
          .eq("id", runId)
      ).error,
    ).not.toBeNull();
    expect(
      (
        await other.client
          .from("discovery_runs")
          .update({ query_text: "altered" })
          .eq("id", runId)
      ).error,
    ).not.toBeNull();
    expect(
      (
        await operator.client.rpc("finalize_discovery", {
          p_owner_id: operator.id,
          p_run_id: runId,
          p_request_id: randomUUID(),
          p_records: [],
          p_duplicate_count: 0,
          p_invalid_count: 0,
        })
      ).error,
    ).not.toBeNull();
    expect((await store.getRun(operator.id, runId))?.query).toBe(input.query);
  });

  it("replays a concurrent key and rejects a different key during the live lease", async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let entered!: () => void;
    const providerEntered = new Promise<void>((resolve) => {
      entered = resolve;
    });
    const searchPage: SearchProvider["searchPage"] = async (input, signal) => {
      entered();
      await gate;
      return syntheticProvider.searchPage(input, signal);
    };
    const deps = {
      store: storeFor(operator),
      providers: { synthetic: { ...syntheticProvider, searchPage } },
    };
    const input = createInput();
    const pending = startDiscovery(operator, input, deps);
    try {
      await Promise.race([providerEntered, pending]);
      await expect(
        startDiscovery(operator, input, deps),
      ).resolves.toMatchObject({ ok: true, data: { status: "running" } });
      await expect(
        startDiscovery(operator, createInput("whole"), deps),
      ).resolves.toMatchObject({ ok: false, error: { code: "BUSY" } });
    } finally {
      release();
      await expect(pending).resolves.toMatchObject({
        ok: true,
        data: { status: "succeeded", resultCount: 3 },
      });
    }
  });

  it("deduplicates rediscovery and reopens the source version, sort, filter, and history", async () => {
    const store = storeFor(operator);
    const first = await startDiscovery(operator, createInput(), {
      store,
      providers,
    });
    const second = await startDiscovery(
      operator,
      createInput("#lifeinsurance"),
      {
        store,
        providers: {
          synthetic: {
            key: "synthetic",
            searchPage: async () => ({ records: [rework, rework] }),
          },
        },
      },
    );
    if (!first.ok || !second.ok)
      throw new Error("Fixture searches did not finish.");
    expect(first.data).toMatchObject({
      status: "succeeded",
      duplicateCount: 1,
      resultCount: 3,
    });
    expect(second.data).toMatchObject({
      status: "succeeded",
      duplicateCount: 1,
      resultCount: 1,
    });
    const original = await listMemberships(
      operator.client,
      operator.id,
      first.data.id,
    );
    const repeated = await listMemberships(
      operator.client,
      operator.id,
      second.data.id,
    );
    expect(original[0].conversation).toMatchObject({
      id: repeated[0].conversation.id,
      version: 2,
      seenVersion: 1,
      source: { label: "Synthetic Data", synthetic: true, url: null },
      text: rework.text,
    });
    expect(repeated[0].conversation.seenVersion).toBe(2);
    const filters = { sort: "newest", limit: "1" };
    const page = pageResults(
      original,
      parseResultOptions(first.data.id, filters)!,
    );
    expect(page.items[0].source.externalId).toBe("fixture-term-length");
    const next = pageResults(
      original,
      parseResultOptions(first.data.id, {
        ...filters,
        cursor: page.nextCursor,
      })!,
    );
    expect(next.items[0].source.externalId).toBe("fixture-term-definition");
    expect(
      parseResultOptions(second.data.id, {
        ...filters,
        cursor: page.nextCursor,
      }),
    ).toBeNull();
    expect(
      pageResults(
        original,
        parseResultOptions(first.data.id, { filter: "eligible" })!,
      ).items,
    ).toEqual([]);
    const history = await listRuns(
      operator.client,
      operator.id,
      parseHistoryOptions({ limit: "1" })!,
    );
    expect(history.items[0].id).toBe(second.data.id);
    const older = await listRuns(
      operator.client,
      operator.id,
      parseHistoryOptions({ limit: "1", cursor: history.nextCursor })!,
    );
    expect(older).toMatchObject({
      items: [{ id: first.data.id }],
      nextCursor: null,
    });
  });

  it("hides expired sources and keeps the completed run's recorded count", async () => {
    const store = storeFor(operator);
    const input = createInput("term");
    const fixtures = {
      synthetic: {
        key: "synthetic",
        searchPage: async () => ({ records: [rework] }),
      },
    } as const;
    const result = await startDiscovery(operator, input, {
      store,
      providers: fixtures,
    });
    if (!result.ok) throw new Error(result.error.code);
    const [membership] = await listMemberships(
      operator.client,
      operator.id,
      result.data.id,
    );
    const conversationId = membership.conversation.id;
    const withheld = await writer
      .from("conversations")
      .update({ availability: "withheld", body: null })
      .eq("id", conversationId);
    expect(withheld.error).toBeNull();
    expect(
      (await listRuns(operator.client, operator.id, parseHistoryOptions({})!))
        .items,
    ).toMatchObject([
      { id: result.data.id, resultCount: 1, availableCount: 0 },
    ]);
    const now = Date.now();
    const expired = await writer
      .from("conversations")
      .update({
        first_seen_at: new Date(now - 31 * 86_400_000).toISOString(),
        last_seen_at: new Date(now - 31 * 86_400_000).toISOString(),
        expires_at: new Date(now - 86_400_000).toISOString(),
      })
      .eq("id", conversationId);
    expect(expired.error).toBeNull();

    expect(
      await listMemberships(operator.client, operator.id, result.data.id),
    ).toEqual([]);
    expect(
      (
        await operator.client
          .from("conversations")
          .select("id")
          .eq("id", conversationId)
      ).data,
    ).toEqual([]);
    expect((await store.getRun(operator.id, result.data.id))?.resultCount).toBe(
      1,
    );
    const history = await listRuns(
      operator.client,
      operator.id,
      parseHistoryOptions({})!,
    );
    expect(history.items).toMatchObject([
      {
        id: result.data.id,
        resultCount: 1,
        availableCount: 0,
        expiredSourceCount: 0,
      },
    ]);
    await expect(
      startDiscovery(operator, createInput("term"), {
        store,
        providers: fixtures,
      }),
    ).resolves.toMatchObject({
      ok: true,
      data: {
        status: "succeeded",
        resultCount: 0,
        invalidCount: 0,
        expiredSourceCount: 1,
      },
    });
  });

  it("writes partial and failed outcomes, and links a deliberate retry", async () => {
    const store = storeFor(operator);
    const searchPage = vi
      .fn<SearchProvider["searchPage"]>()
      .mockResolvedValueOnce({ records: [rework], nextCursor: "next" })
      .mockRejectedValue(new ProviderFailure("PROVIDER_RATE_LIMITED"));
    const input = createInput();
    const partial = await startDiscovery(operator, input, {
      store,
      providers: { synthetic: { key: "synthetic", searchPage } },
    });
    expect(partial).toMatchObject({
      ok: true,
      data: {
        status: "partial",
        resultCount: 1,
        errorCode: "PROVIDER_RATE_LIMITED",
      },
    });
    if (!partial.ok) throw new Error(partial.error.code);
    const retryOf = partial.data.id;

    const invalid = await startDiscovery(
      operator,
      { ...createInput("whole"), retryOf },
      { store, providers },
    );
    expect(invalid).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
    const unavailable: SearchProvider = {
      key: "synthetic",
      searchPage: async () => {
        throw new Error("Fixture upstream diagnostic");
      },
    };
    const failed = await startDiscovery(
      operator,
      { ...createInput(), retryOf },
      { store, providers: { synthetic: unavailable } },
    );
    expect(failed).toMatchObject({
      ok: true,
      data: {
        status: "failed",
        resultCount: 0,
        errorCode: "PROVIDER_FAILED",
        retryOf,
      },
    });
    expect(JSON.stringify(failed)).not.toContain("Fixture upstream diagnostic");
    if (!failed.ok) throw new Error(failed.error.code);
    const history = await listRuns(
      operator.client,
      operator.id,
      parseHistoryOptions({ status: "failed" })!,
    );
    expect(history.items).toMatchObject([
      {
        id: failed.data.id,
        status: "failed",
        resultCount: 0,
        availableCount: 0,
        errorCode: "PROVIDER_FAILED",
      },
    ]);
    const rerun = await startDiscovery(
      operator,
      { ...createInput(), retryOf },
      { store, providers },
    );
    expect(rerun).toMatchObject({
      ok: true,
      data: { status: "succeeded", resultCount: 3, retryOf },
    });
    expect((await store.getRun(operator.id, retryOf))?.status).toBe("partial");
  });

  it("rejects late completion and keeps failed transaction writes atomic", async () => {
    const store = storeFor(operator);
    const requestId = randomUUID();
    const input = {
      ownerId: operator.id,
      provider: "synthetic",
      queryText: "term",
      operationKey: randomUUID(),
      inputHash: "a".repeat(64),
      requestId,
    } as const;
    const reservation = await store.reserve(input);
    if (reservation.outcome !== "reserved")
      throw new Error("Expected a fresh run.");
    const { runId } = reservation;
    const completion = {
      ownerId: operator.id,
      runId,
      requestId,
      invalidCount: 0,
      duplicateCount: 0,
      errorCode: null,
    };
    await expect(
      store.finish({
        ...completion,
        records: [
          rework,
          { ...rework, externalId: "fixture-invalid", text: "" },
        ],
      }),
    ).rejects.toThrow("Could not finalize");
    expect(
      (await operator.client.from("conversations").select("id")).data,
    ).toEqual([]);
    expect((await store.getRun(operator.id, runId))?.status).toBe("running");
    const now = Date.now();
    expect(
      (
        await writer
          .from("discovery_runs")
          .update({
            started_at: new Date(now - 60_000).toISOString(),
            lease_expires_at: new Date(now - 30_000).toISOString(),
          })
          .eq("id", runId)
      ).error,
    ).toBeNull();
    expect((await store.getRun(operator.id, runId))?.status).toBe("expired");
    await store.finish({ ...completion, records: [rework] });
    await store.finish({ ...completion, records: [rework] });
    expect(await store.getRun(operator.id, runId)).toMatchObject({
      status: "expired",
      errorCode: "RUN_EXPIRED",
      resultCount: 0,
    });
    expect(await listMemberships(operator.client, operator.id, runId)).toEqual(
      [],
    );
    expect(
      (
        await operator.client
          .from("audit_events")
          .select("to_state")
          .eq("entity_id", runId)
          .eq("action", "discovery.finished")
      ).data,
    ).toEqual([{ to_state: "expired" }]);
  });

  it("enforces the per-minute quota without charging idempotent replays", async () => {
    const store = storeFor(operator);
    const input = createInput("unmatched");
    const first = await startDiscovery(operator, input, { store, providers });
    expect(first).toMatchObject({
      ok: true,
      data: { status: "succeeded", resultCount: 0 },
    });
    for (let index = 0; index < 4; index += 1) {
      await expect(
        startDiscovery(operator, createInput("unmatched"), {
          store,
          providers,
        }),
      ).resolves.toMatchObject({ ok: true });
    }
    await expect(
      startDiscovery(operator, createInput("unmatched"), { store, providers }),
    ).resolves.toMatchObject({
      ok: false,
      error: { code: "RATE_LIMITED", retryAfterSeconds: expect.any(Number) },
    });
    await expect(
      startDiscovery(operator, input, { store, providers }),
    ).resolves.toEqual(first);
  });
});
