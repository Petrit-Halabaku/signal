import "server-only";
import { createHash } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { policyVersion } from "../../domain/assessment";
import {
  providerErrors,
  runStatuses,
  sources,
  type Page,
  type ProviderKey,
  type Run,
} from "../../domain/discovery";
import type {
  HistoryOptions,
  Membership,
} from "../../features/discovery/read-options";
import { encodeCursor } from "../../features/paging";
import {
  reservationErrors,
  type DiscoveryStore,
} from "../../features/discovery/start-discovery";
import { localSupabaseConfig, supabaseFetch } from "../auth/config";
import { assessmentColumns, readAssessment } from "./assessment";
import type { Database, Tables } from "./database.types";

const runColumns =
  "id, provider_key, query_text, status, started_at, lease_expires_at, finished_at, result_count, duplicate_count, invalid_count, expired_source_count, error_code, retry_of";
const statusSchema = z.enum(runStatuses);
const runErrorSchema = z.enum([...providerErrors, "RUN_EXPIRED"]).nullable();

function toRun(
  row: Omit<
    Tables<"discovery_runs">,
    "owner_id" | "operation_key" | "input_hash" | "expires_at"
  >,
): Run {
  const expired =
    row.status === "running" && Date.parse(row.lease_expires_at) <= Date.now();
  return {
    id: row.id,
    provider: providerKey(row.provider_key),
    query: row.query_text,
    status: expired ? "expired" : statusSchema.parse(row.status),
    startedAt: row.started_at,
    leaseExpiresAt: row.lease_expires_at,
    finishedAt: expired ? row.lease_expires_at : row.finished_at,
    resultCount: row.result_count,
    duplicateCount: row.duplicate_count,
    invalidCount: row.invalid_count,
    expiredSourceCount: row.expired_source_count,
    errorCode: expired ? "RUN_EXPIRED" : runErrorSchema.parse(row.error_code),
    retryOf: row.retry_of,
  };
}

type Client = SupabaseClient<Database>;

function providerKey(value: string): ProviderKey {
  if (!Object.hasOwn(sources, value))
    throw new Error("Unexpected discovery provider");
  return value as ProviderKey;
}

export async function getRun(client: Client, ownerId: string, runId: string) {
  const { data, error } = await client
    .from("discovery_runs")
    .select(runColumns)
    .eq("owner_id", ownerId)
    .eq("id", runId)
    .maybeSingle();
  if (error) throw new Error("Could not read discovery run");
  return data ? toRun(data) : null;
}

export async function listRuns(
  client: Client,
  ownerId: string,
  options: HistoryOptions,
): Promise<Page<Run & { availableCount: number }>> {
  const { after, status, limit } = options;
  let query = client
    .from("discovery_runs")
    .select(
      `${runColumns}, available:run_results!run_results_run_fkey(source:conversations!run_results_conversation_fkey!inner(id))`,
    )
    .eq("owner_id", ownerId)
    .not("available.source.body", "is", null);
  const now = new Date().toISOString();

  if (status === "expired") {
    query = query.or(
      `status.eq.expired,and(status.eq.running,lease_expires_at.lte.${now})`,
    );
  } else if (status) {
    query = query.eq("status", status);
    if (status === "running") query = query.gt("lease_expires_at", now);
  }
  if (after) {
    query = query.or(
      `started_at.lt.${after.startedAt},and(started_at.eq.${after.startedAt},id.lt.${after.id})`,
    );
  }

  const { data, error } = await query
    .order("started_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(limit + 1);
  if (error) throw new Error("Could not read discovery history");

  const page = data.slice(0, limit);
  const last = page.at(-1);
  return {
    items: page.map(({ available, ...row }) => ({
      ...toRun(row),
      availableCount: available.length,
    })),
    nextCursor:
      last && data.length > limit
        ? encodeCursor({
            id: last.id,
            startedAt: last.started_at,
            status: status ?? null,
          })
        : null,
  };
}

export async function listMemberships(
  client: Client,
  ownerId: string,
  runId: string,
): Promise<Membership[]> {
  const { data, error } = await client
    .from("run_results")
    .select(
      `position, seen_version, source:conversations!run_results_conversation_fkey!inner(id, provider_key, external_id, source_url, body, posted_at, tags, source_version, assessments!assessments_conversation_fkey(${assessmentColumns}))`,
    )
    .eq("owner_id", ownerId)
    .eq("run_id", runId)
    .eq("source.assessments.policy_version", policyVersion)
    .order("position");
  if (error) throw new Error("Could not read discovery results");

  return data.map(({ position, seen_version, source }) => {
    const provider = providerKey(source.provider_key);
    const assessment = readAssessment(source.assessments[0]);
    return {
      position,
      assessment,
      conversation: {
        id: source.id,
        source: {
          ...sources[provider],
          externalId: source.external_id,
          url: source.source_url,
        },
        text: source.body,
        postedAt: source.posted_at,
        tags: source.tags,
        version: source.source_version,
        seenVersion: seen_version,
        eligibility: assessment?.eligibility ?? "unassessed",
        reasonCodes: assessment?.reasonCodes ?? [],
      },
    };
  });
}

export function serviceClient() {
  const config = localSupabaseConfig();
  const secret = process.env.SUPABASE_SECRET_KEY;
  return config && secret
    ? createClient<Database>(config.url, secret, {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
          detectSessionInUrl: false,
        },
        global: { fetch: supabaseFetch },
      })
    : null;
}

export function discoveryStore(reader: Client, writer: Client): DiscoveryStore {
  return {
    getRun: (ownerId, runId) => getRun(reader, ownerId, runId),
    async reserve(input) {
      const { data, error } = await writer
        .rpc("reserve_discovery", {
          p_owner_id: input.ownerId,
          p_provider_key: input.provider,
          p_query_text: input.queryText,
          p_operation_key: input.operationKey,
          p_input_hash: input.inputHash,
          p_request_id: input.requestId,
          p_retry_of: input.retryOf,
        })
        .single();
      if (error) throw new Error("Could not reserve discovery run");

      if (
        (data.outcome === "reserved" || data.outcome === "replayed") &&
        data.run_id
      ) {
        return { outcome: data.outcome, runId: data.run_id };
      }
      return {
        outcome: "rejected",
        code: z.enum(reservationErrors).parse(data.outcome),
        retryAfterSeconds: data.retry_after_seconds ?? undefined,
      };
    },
    async finish(input) {
      const { error } = await writer.rpc("finalize_discovery", {
        p_owner_id: input.ownerId,
        p_run_id: input.runId,
        p_request_id: input.requestId,
        p_records: input.records.map((record) => ({
          external_id: record.externalId,
          source_url: record.sourceUrl,
          body: record.text,
          posted_at: record.postedAt,
          language: record.language,
          tags: record.tags,
          content_hash: createHash("sha256")
            .update(JSON.stringify(record))
            .digest("hex"),
        })),
        p_duplicate_count: input.duplicateCount,
        p_invalid_count: input.invalidCount,
        p_error_code: input.errorCode ?? undefined,
      });
      if (error) throw new Error("Could not finalize discovery run");
    },
  };
}
