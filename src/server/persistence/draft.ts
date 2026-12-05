import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Page } from "../../domain/discovery";
import { draftPolicyVersion, type Draft } from "../../domain/draft";
import { encodeCursor } from "../../features/paging";
import {
  draftFailures,
  type DraftStore,
} from "../../features/review/generate-draft";
import type { ReviewOptions } from "../../features/review/read-options";
import {
  assessmentColumns,
  getAssessmentSubject,
  readAssessment,
} from "./assessment";
import type { Database, Tables } from "./database.types";

type Client = SupabaseClient<Database>;
const draftColumns =
  "id, conversation_id, assessment_id, source_version, revision, state, body, origin, validation_version, state_changed_at";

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
  | "validation_version"
  | "state_changed_at"
>;

function readDraft(row: DraftRow): Draft {
  if (
    row.state !== "pending" ||
    row.body === null ||
    row.origin !== "generated" ||
    row.validation_version !== draftPolicyVersion
  ) {
    throw new Error("Unexpected pending draft");
  }
  return {
    id: row.id,
    conversationId: row.conversation_id,
    assessmentId: row.assessment_id,
    sourceVersion: row.source_version,
    revision: row.revision,
    state: row.state,
    text: row.body,
    origin: row.origin,
    validationVersion: row.validation_version,
    updatedAt: row.state_changed_at,
  };
}

export async function getPendingDraft(
  reader: Client,
  ownerId: string,
  lookup: { draftId: string } | { conversationId: string },
) {
  const query = reader
    .from("response_drafts")
    .select(draftColumns)
    .eq("owner_id", ownerId)
    .eq("state", "pending");
  const { data, error } = await (
    "draftId" in lookup
      ? query.eq("id", lookup.draftId)
      : query.eq("conversation_id", lookup.conversationId)
  ).maybeSingle();
  if (error) throw new Error("Could not read pending draft");
  return data ? readDraft(data) : null;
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
) {
  const { data, error } = await reader
    .from("response_drafts")
    .select(
      `${draftColumns}, assessment:assessments!response_drafts_assessment_fkey!inner(${assessmentColumns}, source:conversations!assessments_conversation_fkey!inner(body, external_id, source_version))`,
    )
    .eq("owner_id", ownerId)
    .eq("id", draftId)
    .eq("state", "pending")
    .maybeSingle();
  if (error) throw new Error("Could not read draft details");
  if (!data) return null;
  const assessment = readAssessment(data.assessment);
  const source = data.assessment.source;
  if (
    !assessment ||
    !source.body ||
    source.source_version !== data.source_version
  )
    return null;
  return {
    draft: readDraft(data),
    assessment,
    source: { text: source.body, fixtureId: source.external_id },
  };
}

export function draftStore(reader: Client, writer: Client): DraftStore {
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
      const draft = await getPendingDraft(reader, ownerId, {
        draftId: receipt.draft_id,
      });
      return draft ? { draft } : { code: "STALE_SOURCE", requestId };
    }
    return {
      code: z.enum(draftFailures).parse(receipt.outcome),
      requestId,
      retryAfterSeconds: receipt.retry_after_seconds ?? undefined,
    };
  }

  return {
    getSubject: (ownerId, request) =>
      getAssessmentSubject(reader, ownerId, request),
    async reserve({ ownerId, request, requestId, inputHash }) {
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
            : { p_body: output.text }),
        })
        .single();
      if (error) throw new Error("Could not finish draft generation");
      return readReceipt(ownerId, data);
    },
  };
}
