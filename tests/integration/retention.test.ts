import { randomUUID } from "node:crypto";
import { promisify } from "node:util";
import { execFile, spawnSync } from "node:child_process";
import { afterEach, describe, expect, it, vi } from "vitest";
import { assessConversation } from "../../src/features/assessment/assess-conversation";
import { startDiscovery } from "../../src/features/discovery/start-discovery";
import {
  generateDraft,
  regenerateDraft,
} from "../../src/features/review/generate-draft";
import { reviewDraft } from "../../src/features/review/review-draft";
import { assessFixture } from "../../src/server/ai/fixture-assessment";
import { draftFixture } from "../../src/server/ai/fixture-draft";
import { fixtureIdentityAdapter } from "../fixtures/mock-draft-adapter";
import { assessmentStore } from "../../src/server/persistence/assessment";
import { listAudit } from "../../src/server/persistence/audit";
import {
  discoveryStore,
  listMemberships,
} from "../../src/server/persistence/discovery";
import { draftStore, reviewStore } from "../../src/server/persistence/draft";
import { syntheticProvider } from "../../src/server/providers/synthetic";
import {
  executeLocalSql,
  queryLocalStack,
} from "../../scripts/local-stack.mjs";
import { localOperators, type Operator } from "./local-operators";

vi.mock("server-only", () => ({}));

const users = localOperators();
const { writer } = users;

async function seedRun(operator: Operator, operationKey = randomUUID()) {
  const run = await startDiscovery(
    operator,
    {
      provider: "synthetic",
      query: "term #lifeinsurance",
      operationKey,
    },
    {
      store: discoveryStore(operator.client, writer),
      providers: { synthetic: syntheticProvider },
    },
  );
  if (!run.ok) throw new Error(run.error.code);
  const memberships = await listMemberships(
    operator.client,
    operator.id,
    run.data.id,
  );
  const source = memberships.find(
    ({ conversation }) =>
      conversation.source.externalId === "fixture-term-comparison",
  )?.conversation;
  if (!source) throw new Error("Missing fixture");
  return {
    runId: run.data.id,
    conversationId: source.id,
    sourceVersion: source.version,
  };
}

async function seedDraft(operator: Operator) {
  const source = await seedRun(operator);
  const assessment = await assessConversation(
    operator,
    { ...source, operationKey: randomUUID() },
    {
      store: assessmentStore(operator.client, writer),
      adapter: assessFixture,
    },
  );
  if (!assessment.ok) throw new Error(assessment.error.code);
  const input = {
    ...source,
    assessmentId: assessment.data.id,
    operationKey: randomUUID(),
  };
  const options = {
    store: draftStore(operator.client, writer),
    adapter: draftFixture,
  };
  const draft = await generateDraft(operator, input, options);
  if (!draft.ok) throw new Error(draft.error.code);
  return { input, draft: draft.data, options };
}

function cleanup(owner: string, execute = false, cutoff = "clock_timestamp()") {
  return queryLocalStack(
    "select * from signal_maintenance.purge_expired('" +
      owner +
      "', " +
      cutoff +
      ", " +
      execute +
      ")",
  )[0];
}

function expireSource(id: string) {
  executeLocalSql(
    "update public.conversations set first_seen_at = now() - interval '2 days', last_seen_at = now() - interval '2 days', expires_at = now() - interval '1 day' where id = '" +
      id +
      "'",
  );
}

function expireRun(id: string) {
  executeLocalSql(
    "update public.discovery_runs set started_at = now() - interval '2 days', lease_expires_at = now() - interval '47 hours', expires_at = now() - interval '1 day' where id = '" +
      id +
      "'",
  );
}

function physicalState(owner: string) {
  return queryLocalStack(
    "select (select count(*) from public.discovery_runs where owner_id = o.id) runs, " +
      "(select count(*) from public.conversations where owner_id = o.id) sources, " +
      "(select count(*) from public.run_results where owner_id = o.id) memberships, " +
      "(select count(*) from public.assessments where owner_id = o.id) assessments, " +
      "(select count(*) from public.response_drafts where owner_id = o.id) drafts, " +
      "(select count(*) from public.review_decisions where owner_id = o.id) decisions, " +
      "(select count(*) from public.ai_executions where owner_id = o.id) executions, " +
      "(select count(*) from public.audit_events where owner_id = o.id) audit " +
      "from auth.users o where o.id = '" +
      owner +
      "'",
  )[0];
}

describe("P2-07 local retention", () => {
  afterEach(users.cleanup);

  it("uses an inclusive expiry boundary and reports counts without domain writes", async () => {
    const operator = await users.createOperator();
    const { input } = await seedDraft(operator);
    expireSource(input.conversationId);
    const before = physicalState(operator.id);
    const boundary =
      "(select expires_at from public.conversations where id = '" +
      input.conversationId +
      "')";
    expect(
      cleanup(operator.id, false, boundary + " - interval '1 microsecond'"),
    ).toMatchObject({ sources: 0 });
    expect(cleanup(operator.id, false, boundary)).toMatchObject({
      sources: 1,
      executions_detached: 1,
    });
    expect(cleanup(operator.id)).toEqual(cleanup(operator.id));
    expect(physicalState(operator.id)).toEqual(before);

    const preview = spawnSync(
      process.execPath,
      ["scripts/retention-local.mjs", "--owner", operator.id],
      {
        env: {
          ...process.env,
          PGHOST: "external.invalid",
          PGHOSTADDR: "192.0.2.1",
          PGPORT: "4321",
        },
        encoding: "utf8",
      },
    );
    expect(preview.status).toBe(0);
    expect(preview.stderr).toBe("");
    expect(JSON.parse(preview.stdout)).toMatchObject({
      mode: "dry-run",
      sources: 1,
    });
    expect(preview.stdout).not.toContain(operator.id);
    expect(physicalState(operator.id)).toEqual(before);
    expect(() => cleanup(randomUUID())).toThrow("Local database query failed.");

    const denied = await operator.client
      .schema("public")
      .rpc("purge_expired" as never, { p_owner_id: operator.id } as never);
    expect(denied.error).toBeTruthy();
    expect(() =>
      executeLocalSql(
        "set role service_role; select * from signal_maintenance.purge_expired('" +
          operator.id +
          "', now(), false)",
      ),
    ).toThrow();
  });

  it("refuses hard deletion through each execution relationship before detachment", async () => {
    const operator = await users.createOperator();
    const { input, draft, options } = await seedDraft(operator);
    const child = await regenerateDraft(
      operator,
      {
        runId: input.runId,
        operationKey: randomUUID(),
        draftId: draft.id,
        expectedRevision: 1,
      },
      options,
    );
    if (!child.ok) throw new Error(child.error.code);
    const before = physicalState(operator.id);
    for (const [table, column, id] of [
      ["run_results", "run_id", input.runId],
      ["assessments", "id", input.assessmentId],
      ["response_drafts", "id", draft.id],
    ]) {
      expect(() =>
        executeLocalSql(
          "delete from public." +
            table +
            " where " +
            column +
            " = '" +
            id +
            "'",
        ),
      ).toThrow();
    }
    expect(physicalState(operator.id)).toEqual(before);
  });

  it("hides expired owned content before purging cascades and preserves ID-only audit and accounting", async () => {
    const operator = await users.createOperator();
    const other = await users.createOperator();
    const otherRun = await seedRun(other);
    const { input, draft, options } = await seedDraft(operator);
    const child = await regenerateDraft(
      operator,
      {
        runId: input.runId,
        operationKey: randomUUID(),
        draftId: draft.id,
        expectedRevision: 1,
      },
      options,
    );
    if (!child.ok) throw new Error(child.error.code);
    const review = await reviewDraft(
      operator,
      {
        draftId: child.data.id,
        expectedRevision: 2,
        operationKey: randomUUID(),
        action: "approve",
        reviewAttested: true,
      },
      reviewStore(operator.client, writer),
    );
    expect(review.ok).toBe(true);
    expireRun(input.runId);
    expireSource(input.conversationId);

    for (const { client } of [operator, other]) {
      const reads = await Promise.all([
        client.from("discovery_runs").select("id").eq("id", input.runId),
        client
          .from("conversations")
          .select("id")
          .eq("id", input.conversationId),
        client
          .from("run_results")
          .select("conversation_id")
          .eq("conversation_id", input.conversationId),
        client.from("assessments").select("id").eq("id", input.assessmentId),
        client
          .from("response_drafts")
          .select("id")
          .eq("conversation_id", input.conversationId),
        client
          .from("review_decisions")
          .select("id")
          .eq("draft_id", child.data.id),
      ]);
      for (const read of reads) {
        expect(read.error).toBeNull();
        expect(read.data).toEqual([]);
      }
    }
    const raw = await operator.client.from("ai_executions").select("id");
    expect(raw.error).toBeTruthy();

    expect(cleanup(operator.id, true)).toMatchObject({
      sources: 1,
      runs: 1,
      executions_detached: 2,
    });
    expect(cleanup(operator.id, true)).toMatchObject({
      sources: 0,
      runs: 0,
      executions_detached: 0,
    });
    expect(physicalState(operator.id)).toMatchObject({
      sources: 2,
      runs: 0,
      memberships: 0,
      assessments: 0,
      drafts: 0,
      decisions: 0,
      executions: 2,
    });
    expect(physicalState(other.id)).toMatchObject({
      runs: 1,
      sources: 3,
      memberships: 3,
    });
    const stillOwned = await other.client
      .from("discovery_runs")
      .select("id")
      .eq("id", otherRun.runId);
    expect(stillOwned.data).toHaveLength(1);
    const audit = await operator.client
      .from("audit_events")
      .select("action, entity_id")
      .order("action");
    expect(audit.data).toEqual(
      expect.arrayContaining([
        { action: "retention.purged", entity_id: input.runId },
        { action: "retention.purged", entity_id: input.conversationId },
        { action: "draft.regenerated", entity_id: child.data.id },
      ]),
    );
    const lineage = queryLocalStack(
      "select action, draft_id, parent_draft_id from public.audit_events where owner_id = '" +
        operator.id +
        "' and action in ('draft.decided', 'draft.regenerated') order by action",
    );
    expect(lineage).toEqual([
      {
        action: "draft.decided",
        draft_id: child.data.id,
        parent_draft_id: null,
      },
      {
        action: "draft.regenerated",
        draft_id: child.data.id,
        parent_draft_id: draft.id,
      },
    ]);
    const history = await listAudit(operator.client, operator.id, {
      entityId: draft.id,
      limit: 10,
      after: undefined,
    });
    expect(history.items.map(({ action }) => action)).toEqual(
      expect.arrayContaining(["draft.regenerated", "draft.generated"]),
    );
    const entries = queryLocalStack(
      "select run_id, assessment_id, parent_id, conversation_id, result_id, input_hash, detached_at is not null as detached, reserved_microusd from public.ai_executions where owner_id = '" +
        operator.id +
        "'",
    );
    expect(entries).toHaveLength(2);
    for (const entry of entries)
      expect(entry).toEqual({
        run_id: null,
        assessment_id: null,
        parent_id: null,
        conversation_id: null,
        result_id: null,
        input_hash: null,
        detached: true,
        reserved_microusd: 0,
      });

    expect((await seedRun(operator)).conversationId).not.toBe(
      input.conversationId,
    );
  });

  it("preserves live provenance on run-only purge and rolls back partial work", async () => {
    const operator = await users.createOperator();
    const { input, draft } = await seedDraft(operator);
    expireRun(input.runId);
    const before = physicalState(operator.id);
    executeLocalSql(
      "begin; select * from signal_maintenance.purge_expired('" +
        operator.id +
        "', now(), true); rollback",
    );
    expect(physicalState(operator.id)).toEqual(before);
    expect(cleanup(operator.id, true)).toMatchObject({
      sources: 0,
      runs: 1,
      executions_detached: 1,
    });
    expect(physicalState(operator.id)).toMatchObject({
      drafts: 1,
      assessments: 1,
      executions: 1,
    });
    const [entry] = queryLocalStack(
      "select execution.run_id, execution.assessment_id, execution.result_id, execution.input_hash, draft.ai_execution_id = execution.id as linked from public.ai_executions execution join public.response_drafts draft on draft.ai_execution_id = execution.id where draft.id = '" +
        draft.id +
        "'",
    );
    expect(entry).toEqual({
      run_id: null,
      assessment_id: input.assessmentId,
      result_id: draft.id,
      input_hash: null,
      linked: true,
    });
  });
});

describe("P2-07 retention accounting and recovery", () => {
  afterEach(users.cleanup);

  it("keeps an exact UTC-day limit after source purge and expires detached accounting and audit independently", async () => {
    const operator = await users.createOperator();
    const { input } = await seedDraft(operator);
    const owner = operator.id;
    executeLocalSql(
      "insert into public.ai_executions (owner_id, run_id, conversation_id, assessment_id, source_version, operation_key, request_id, input_hash, engine, model_id, prompt_version, started_at, lease_expires_at, finished_at, latency_ms, status, error_code) select e.owner_id,e.run_id,e.conversation_id,e.assessment_id,e.source_version,gen_random_uuid(),gen_random_uuid(),e.input_hash,e.engine,e.model_id,e.prompt_version,e.started_at,e.lease_expires_at,e.finished_at,0,'failed','AI_FAILED' from public.ai_executions e cross join generate_series(1,19) where owner_id = '" +
        owner +
        "'",
    );
    expireSource(input.conversationId);
    expect(cleanup(owner, true)).toMatchObject({
      sources: 1,
      executions_detached: 20,
      executions_purged: 0,
      audit_purged: 0,
    });
    const [counts] = queryLocalStack(
      "select count(*) attempts from public.ai_executions where owner_id = '" +
        owner +
        "' and started_at >= date_trunc('day', now(), 'UTC')",
    );
    expect(counts).toEqual({ attempts: 20 });
    const source = await seedRun(operator);
    const assessment = await assessConversation(
      operator,
      { ...source, operationKey: randomUUID() },
      {
        store: assessmentStore(operator.client, writer),
        adapter: assessFixture,
      },
    );
    if (!assessment.ok) throw new Error(assessment.error.code);
    const adapter = fixtureIdentityAdapter(draftFixture.propose);
    await expect(
      generateDraft(
        operator,
        {
          ...source,
          assessmentId: assessment.data.id,
          operationKey: randomUUID(),
        },
        {
          store: draftStore(operator.client, writer),
          adapter,
        },
      ),
    ).resolves.toMatchObject({ ok: false, error: { code: "RATE_LIMITED" } });
    expect(adapter.propose).not.toHaveBeenCalled();

    executeLocalSql(
      "update public.ai_executions set started_at = now() - interval '31 days' where owner_id = '" +
        owner +
        "'",
    );
    executeLocalSql(
      "update public.audit_events set expires_at = now() where owner_id = '" +
        owner +
        "' and action = 'draft.generated'",
    );
    const hidden = await operator.client
      .from("audit_events")
      .select("id")
      .eq("action", "draft.generated");
    expect(hidden.data).toEqual([]);
    expect(cleanup(owner, true)).toMatchObject({
      executions_purged: 20,
      audit_purged: 1,
    });
    expect(physicalState(owner)).toMatchObject({ executions: 0 });
    const visible = await operator.client
      .from("audit_events")
      .select("entity_kind, to_state")
      .eq("action", "retention.purged");
    expect(visible.data).toContainEqual({
      entity_kind: "conversation",
      to_state: "purged",
    });
    expect(
      visible.data?.filter(({ entity_kind }) => entity_kind === "ai_execution"),
    ).toHaveLength(20);
  }, 25_000);

  it("defers an unresolved fixture lease and serializes cleanup with late finalization", async () => {
    const operator = await users.createOperator();
    const { input, draft, options } = await seedDraft(operator);
    let enter!: () => void;
    let release!: () => void;
    const entered = new Promise<void>((resolve) => {
      enter = resolve;
    });
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const worker = regenerateDraft(
      operator,
      {
        runId: input.runId,
        draftId: draft.id,
        expectedRevision: 1,
        operationKey: randomUUID(),
      },
      {
        ...options,
        adapter: fixtureIdentityAdapter(
          async (...args: Parameters<typeof draftFixture.propose>) => {
            enter();
            await gate;
            return draftFixture.propose(...args);
          },
        ),
      },
    );
    let concurrentBatch: { runs: number; executions_detached: number };
    try {
      await Promise.race([
        entered,
        worker.then(() => {
          throw new Error("Fixture lease was not reserved");
        }),
      ]);
      expireRun(input.runId);
      expect(cleanup(operator.id, true)).toMatchObject({
        runs: 0,
        executions_detached: 0,
      });
      const [reserved] = queryLocalStack(
        "select status, reserved_microusd, run_id, detached_at from public.ai_executions where owner_id = '" +
          operator.id +
          "' and status='reserved'",
      );
      expect(reserved).toEqual({
        status: "reserved",
        reserved_microusd: 0,
        run_id: input.runId,
        detached_at: null,
      });
      const maintenance = promisify(execFile)(process.execPath, [
        "scripts/retention-local.mjs",
        "--owner",
        operator.id,
        "--execute",
      ]);
      release();
      const [completed, { stdout }] = await Promise.all([worker, maintenance]);
      expect(completed).toMatchObject({ ok: false });
      concurrentBatch = JSON.parse(stdout);
    } finally {
      release();
    }
    const retry = cleanup(operator.id, true);
    expect(concurrentBatch.runs + Number(retry.runs)).toBe(1);
    expect(
      concurrentBatch.executions_detached + Number(retry.executions_detached),
    ).toBe(2);
    expect(physicalState(operator.id)).toMatchObject({
      drafts: 1,
      executions: 2,
    });
  }, 25_000);

  it("rolls back detachment and deletion if an ID-only receipt cannot be written", async () => {
    const operator = await users.createOperator();
    const { input } = await seedDraft(operator);
    expireSource(input.conversationId);
    const before = physicalState(operator.id);
    const owner = operator.id;
    const rows = executeLocalSql(
      "begin; alter table public.audit_events add constraint fixture_reject_purge " +
        "check (action <> 'retention.purged' or owner_id <> '" +
        owner +
        "') not valid; " +
        "do $$ begin perform signal_maintenance.purge_expired('" +
        owner +
        "', now(), true); " +
        "raise exception 'Expected receipt rejection'; exception when check_violation then " +
        "if not exists (select 1 from public.conversations where id = '" +
        input.conversationId +
        "') " +
        "or not exists (select 1 from public.ai_executions where owner_id = '" +
        owner +
        "' and detached_at is null) " +
        "then raise exception 'Partial transaction survived'; end if; end $$; select 'rolled back'; rollback",
    );
    expect(rows.trim()).toBe("rolled back");
    expect(physicalState(owner)).toEqual(before);
    expect(cleanup(owner, true)).toMatchObject({
      sources: 1,
      executions_detached: 1,
    });
  }, 25_000);

  it("purges at most twenty roots per batch and safely resumes the next batch", async () => {
    const operator = await users.createOperator();
    executeLocalSql(
      "insert into public.audit_events (owner_id, request_id, action, entity_kind, entity_id, to_state, expires_at) " +
        "select '" +
        operator.id +
        "', gen_random_uuid(), 'discovery.started', 'discovery_run', gen_random_uuid(), 'running', now() " +
        "from generate_series(1,21)",
    );
    expect(cleanup(operator.id)).toMatchObject({ audit_purged: 20 });
    expect(cleanup(operator.id, true)).toMatchObject({ audit_purged: 20 });
    expect(cleanup(operator.id, true)).toMatchObject({ audit_purged: 1 });
    expect(cleanup(operator.id, true)).toMatchObject({ audit_purged: 0 });
  });
});
