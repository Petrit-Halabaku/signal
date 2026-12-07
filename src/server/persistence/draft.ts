import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Page } from "../../domain/discovery";
import {
  draftEngines,
  draftOrigins,
  draftPolicyVersions,
  draftStates,
  evidenceRefs,
  reviewOutcomes,
  reviewReasons,
  type Draft,
  type ReviewDecision,
  type ReviewTarget,
} from "../../domain/draft";
import { encodeCursor } from "../../features/paging";
import {
  draftFailures,
  type DraftStore,
} from "../../features/review/generate-draft";
import type { ReviewOptions } from "../../features/review/read-options";
import {
  reviewFailures,
  type ReviewStore,
} from "../../features/review/review-draft";
import {
  assessmentColumns,
  getAssessmentSubject,
  readAssessment,
} from "./assessment";
import type { Database, Tables } from "./database.types";

type Client = SupabaseClient<Database>;
const draftColumns =
  "id, conversation_id, assessment_id, source_version, revision, state, body, origin, engine, evidence_refs, parent_id, validation_version, state_changed_at";
const decisionColumns = "id, draft_id, outcome, reason_code, created_at";

type DraftRow = Pick<
  Tables<"response_drafts">,
  | "id"
  | "conversation_id"
  | "assessment_id"
  | "source_version"
  | "revision"
  | "state"
  | "body"
  | "origin"
  | "engine"
  | "evidence_refs"
  | "parent_id"
  | "validation_version"
  | "state_changed_at"
>;

function readDraft(row: DraftRow): Draft {
  const validationVersion = z
    .enum(draftPolicyVersions)
    .safeParse(row.validation_version);
  if (!validationVersion.success)
    throw new Error("Unexpected draft validation policy");
  // Provenance is read as stored. An unknown engine stops the read.
  const engine = z.enum(draftEngines).nullable().safeParse(row.engine);
  if (!engine.success) throw new Error("Unexpected draft engine");
  const refs = evidenceRefs.nullable().safeParse(row.evidence_refs);
  if (!refs.success) throw new Error("Unexpected draft evidence references");
  return {
    id: row.id,
    conversationId: row.conversation_id,
    assessmentId: row.assessment_id,
    sourceVersion: row.source_version,
    revision: row.revision,
    state: z.enum(draftStates).parse(row.state),
    text: row.body,
    origin: z.enum(draftOrigins).parse(row.origin),
    parentId: row.parent_id,
    validationVersion: validationVersion.data,
    engine: engine.data,
    evidenceRefs: refs.data,
    updatedAt: row.state_changed_at,
  };
}

function readDecision(
  row: Pick<
    Tables<"review_decisions">,
    "id" | "draft_id" | "outcome" | "reason_code" | "created_at"
  >,
): ReviewDecision {
  return {
    id: row.id,
    draftId: row.draft_id,
    outcome: z.enum(reviewOutcomes).parse(row.outcome),
    reason: z.enum(reviewReasons).nullable().parse(row.reason_code),
    decidedAt: row.created_at,
  };
}

async function getDraft(reader: Client, ownerId: string, draftId: string) {
  const { data, error } = await reader
    .from("response_drafts")
    .select(draftColumns)
    .eq("owner_id", ownerId)
    .eq("id", draftId)
    .neq("state", "withdrawn")
    .maybeSingle();
  if (error) throw new Error("Could not read draft");
  return data ? readDraft(data) : null;
}

export async function getSourceDraft(
  reader: Client,
  ownerId: string,
  conversationId: string,
  sourceVersion: number,
) {
  const { data, error } = await reader
    .from("response_drafts")
    .select("id, state")
    .eq("owner_id", ownerId)
    .eq("conversation_id", conversationId)
    .eq("source_version", sourceVersion)
    .in("state", ["pending", ...reviewOutcomes])
    .maybeSingle();
  if (error) throw new Error("Could not read current draft");
  return data
    ? {
        id: data.id,
        state: z.enum(["pending", ...reviewOutcomes]).parse(data.state),
      }
    : null;
}

export async function listDrafts(
  reader: Client,
  ownerId: string,
  { after, limit, state }: ReviewOptions,
): Promise<Page<Draft>> {
  let query = reader
    .from("response_drafts")
    .select(draftColumns)
    .eq("owner_id", ownerId)
    .eq("state", state);
  if (after) {
    query = query.or(
      `state_changed_at.lt.${after.updatedAt},and(state_changed_at.eq.${after.updatedAt},id.lt.${after.id})`,
    );
  }
  const { data, error } = await query
    .order("state_changed_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(limit + 1);
  if (error) throw new Error("Could not read review inbox");
  const items = data.slice(0, limit).map(readDraft);
  const last = items.at(-1);
  return {
    items,
    nextCursor:
      last && data.length > limit
        ? encodeCursor({ id: last.id, updatedAt: last.updatedAt, state })
        : null,
  };
}

export async function getReview(
  reader: Client,
  ownerId: string,
  draftId: string,
): Promise<(ReviewTarget & { decision: ReviewDecision | null }) | null> {
  const { data, error } = await reader
    .from("response_drafts")
    .select(
      `${draftColumns}, assessment:assessments!response_drafts_assessment_fkey(${assessmentColumns}, source:conversations!assessments_conversation_fkey(provider_key, source_url, body, external_id, language, source_version)), decision:review_decisions!review_decisions_draft_fkey(${decisionColumns})`,
    )
    .eq("owner_id", ownerId)
    .eq("id", draftId)
    .neq("state", "withdrawn")
    .maybeSingle();
  if (error) throw new Error("Could not read draft details");
  if (!data) return null;
  const assessment = readAssessment(data.assessment ?? undefined);
  const source = data.assessment?.source;
  return {
    draft: readDraft(data),
    assessment,
    source:
      source?.body && source.source_version === data.source_version
        ? {
            provider: source.provider_key,
            url: source.source_url,
            fixtureId: source.external_id,
            text: source.body,
            language: source.language,
            sourceVersion: source.source_version,
          }
        : null,
    decision: data.decision ? readDecision(data.decision) : null,
  };
}

export async function getReviewRun(
  reader: Client,
  ownerId: string,
  conversationId: string,
) {
  const { data, error } = await reader
    .from("run_results")
    .select("run_id")
    .eq("owner_id", ownerId)
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: false })
    .order("run_id")
    .limit(1)
    .maybeSingle();
  if (error) throw new Error("Could not read draft source run");
  return data?.run_id ?? null;
}

export function reviewStore(reader: Client, writer: Client): ReviewStore {
  return {
    getTarget: (ownerId, draftId) => getReview(reader, ownerId, draftId),
    async record({ ownerId, request, requestId, inputHash }) {
      const { data, error } = await writer
        .rpc("record_draft_review", {
          p_owner_id: ownerId,
          p_draft_id: request.draftId,
          p_expected_revision: request.expectedRevision,
          p_action: request.action,
          p_operation_key: request.operationKey,
          p_request_id: requestId,
          p_input_hash: inputHash,
          ...(request.action === "edit" ? { p_body: request.text } : {}),
          ...(request.action === "approve"
            ? { p_review_attested: request.reviewAttested }
            : {}),
          ...(request.action === "reject"
            ? { p_reason_code: request.reason }
            : {}),
        })
        .single();
      if (error) throw new Error("Could not record draft review");
      if (data.outcome !== "recorded")
        return { code: z.enum(reviewFailures).parse(data.outcome) };
      if (data.decision_id) {
        const stored = await reader
          .from("review_decisions")
          .select(decisionColumns)
          .eq("owner_id", ownerId)
          .eq("id", data.decision_id)
          .eq("draft_id", data.draft_id)
          .maybeSingle();
        if (stored.error) throw new Error("Could not read review decision");
        return stored.data
          ? { decision: readDecision(stored.data) }
          : { code: "STALE_SOURCE" };
      }
      const draft = await getDraft(reader, ownerId, data.draft_id);
      return draft ? { draft } : { code: "STALE_SOURCE" };
    },
  };
}

export function draftStore(
  reader: Client,
  writer: Client,
): DraftStore & Pick<ReviewStore, "getTarget"> {
  async function readReceipt(
    ownerId: string,
    receipt: {
      outcome: string;
      draft_id: string | null;
      request_id: string | null;
      retry_after_seconds?: number | null;
    },
  ): ReturnType<DraftStore["finish"]> {
    const requestId = receipt.request_id ?? undefined;
    if (receipt.outcome === "recorded" && receipt.draft_id) {
      const draft = await getDraft(reader, ownerId, receipt.draft_id);
      return draft ? { draft } : { code: "STALE_SOURCE", requestId };
    }
    return {
      code: z.enum(draftFailures).parse(receipt.outcome),
      requestId,
      retryAfterSeconds: receipt.retry_after_seconds ?? undefined,
    };
  }

  return {
    getTarget: (ownerId, draftId) => getReview(reader, ownerId, draftId),
    getSubject: (ownerId, request) =>
      getAssessmentSubject(reader, ownerId, request),
    async reserve({
      ownerId,
      request,
      requestId,
      inputHash,
      identity,
      parent,
    }) {
      const { data, error } = await writer
        .rpc("reserve_draft_generation", {
          p_owner_id: ownerId,
          p_run_id: request.runId,
          p_conversation_id: request.conversationId,
          p_assessment_id: request.assessmentId,
          p_source_version: request.sourceVersion,
          p_operation_key: request.operationKey,
          p_request_id: requestId,
          p_input_hash: inputHash,
          p_engine: identity.engine,
          p_model_id: identity.modelId,
          p_prompt_version: identity.promptVersion,
          ...(parent && {
            p_parent_id: parent.draftId,
            p_expected_revision: parent.expectedRevision,
          }),
        })
        .single();
      if (error) throw new Error("Could not reserve draft generation");
      if (data.outcome === "reserved" && data.execution_id)
        return { executionId: data.execution_id };
      return readReceipt(ownerId, data);
    },
    async finish({ ownerId, executionId, output }) {
      const { data, error } = await writer
        .rpc("finish_draft_generation", {
          p_owner_id: ownerId,
          p_execution_id: executionId,
          ...("code" in output
            ? { p_error_code: output.code }
            : { p_body: output.text, p_evidence_refs: output.evidenceRefs }),
        })
        .single();
      if (error) throw new Error("Could not finish draft generation");
      return readReceipt(ownerId, data);
    },
  };
}
