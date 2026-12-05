import { randomBytes, randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ProviderFailure,
  type SearchProvider,
  type SourceRecord,
} from "../../src/domain/provider";
import {
  pageResults,
  parseHistoryOptions,
  parseResultOptions,
} from "../../src/features/discovery/read-options";
import { startDiscovery } from "../../src/features/discovery/start-discovery";
import { localSupabaseConfig } from "../../src/server/auth/config";
import {
  discoveryStore,
  listMemberships,
  listRuns,
  serviceClient,
} from "../../src/server/persistence/discovery";
import type { Database } from "../../src/server/persistence/database.types";
import { syntheticProvider } from "../../src/server/providers/synthetic";

vi.mock("server-only", () => ({}));

const config = localSupabaseConfig();
const elevated = serviceClient();
if (!config || !elevated)
  throw new Error("Run the local Supabase seed before integration tests.");
const writer = elevated;
const clientConfig = config;
const authOptions = {
  auth: { persistSession: false, autoRefreshToken: false },
};
const providers = { synthetic: syntheticProvider };
const createInput = (query = "term #lifeinsurance") => ({
  provider: "synthetic",
  operationKey: randomUUID(),
  query,
});
type Operator = { id: string; client: SupabaseClient<Database> };

const rework: SourceRecord = {
  externalId: "fixture-term-comparison",
  sourceUrl: null,
  text: "What are the differences between term and whole life insurance?",
  postedAt: "2026-11-24T12:00:00Z",
  language: "en",
  tags: ["lifeinsurance"],
};

describe("local Supabase discovery workflow", () => {
  const createdUsers: string[] = [];
  let operator: Operator;

  async function createOperator(): Promise<Operator> {
    const credentials = {
      email: `test-${randomUUID()}@signal.example.com`,
      password: randomBytes(24).toString("base64url"),
    };
    const created = await writer.auth.admin.createUser({
      ...credentials,
      email_confirm: true,
    });
    if (created.error)
      throw new Error(
        `Fixture creation failed (${created.error.code ?? created.error.status}).`,
      );
    createdUsers.push(created.data.user.id);
    const client = createClient<Database>(
      clientConfig.url,
      clientConfig.key,
      authOptions,
    );
    const signedIn = await client.auth.signInWithPassword(credentials);
    if (signedIn.error)
      throw new Error(
        `Fixture sign-in failed (${signedIn.error.code ?? signedIn.error.status}).`,
      );
    return { id: signedIn.data.user.id, client };
  }

  const storeFor = (owner: Operator) => discoveryStore(owner.client, writer);

  beforeEach(async () => {
    operator = await createOperator();
  });

  afterEach(async () => {
    for (const id of createdUsers.splice(0)) {
      const deletion = await writer.auth.admin.deleteUser(id);
      expect(deletion.error).toBeNull();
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
    await expect(
      startDiscovery(operator, { ...input, query: "whole" }, adapters),
    ).resolves.toMatchObject({ ok: false, error: { code: "CONFLICT" } });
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
    const anon = createClient<Database>(
      clientConfig.url,
      clientConfig.key,
      authOptions,
    );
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
    expect(page.items[0].source.fixtureId).toBe("fixture-term-length");
    const next = pageResults(
      original,
      parseResultOptions(first.data.id, {
        ...filters,
        cursor: page.nextCursor,
      })!,
    );
    expect(next.items[0].source.fixtureId).toBe("fixture-term-definition");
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
    await expect(
      startDiscovery(operator, createInput("term"), {
        store,
        providers: fixtures,
      }),
    ).resolves.toMatchObject({
      ok: true,
      data: { status: "succeeded", resultCount: 0 },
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
