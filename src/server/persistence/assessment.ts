import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import {
  assessmentEngine,
  eligibilityStates,
  evidenceRanges,
  intent,
  policyVersion,
  reasonCodes,
  relevance,
  type Assessment,
  type AssessmentRequest,
} from "../../domain/assessment";
import {
  assessmentFailures,
  type AssessmentStore,
} from "../../features/assessment/assess-conversation";
import type { Database, Tables } from "./database.types";

type Client = SupabaseClient<Database>;
export const assessmentColumns =
  "id, source_version, policy_version, engine, relevance, intent, eligibility, reason_codes, evidence";
type AssessmentRow = Pick<
  Tables<"assessments">,
  | "id"
  | "source_version"
  | "policy_version"
  | "engine"
  | "relevance"
  | "intent"
  | "eligibility"
  | "reason_codes"
  | "evidence"
>;

export function readAssessment(
  row: AssessmentRow | undefined,
): Assessment | null {
  if (!row || row.policy_version !== policyVersion) return null;
  return {
    id: row.id,
    sourceVersion: row.source_version,
    policyVersion,
    engine: assessmentEngine.parse(row.engine),
    relevance: relevance.parse(row.relevance),
    intent: intent.parse(row.intent),
    eligibility: z.enum(eligibilityStates).parse(row.eligibility),
    reasonCodes: z
      .array(z.enum(reasonCodes))
      .min(1)
      .max(5)
      .parse(row.reason_codes),
    evidence: evidenceRanges.parse(row.evidence),
  };
}

export async function getAssessmentSubject(
  reader: Client,
  ownerId: string,
  request: AssessmentRequest,
) {
  const { data, error } = await reader
    .from("run_results")
    .select(
      `source:conversations!run_results_conversation_fkey!inner(provider_key, external_id, source_url, body, language, source_version, assessments!assessments_conversation_fkey(${assessmentColumns}))`,
    )
    .eq("owner_id", ownerId)
    .eq("run_id", request.runId)
    .eq("conversation_id", request.conversationId)
    .eq("source.assessments.policy_version", policyVersion)
    .maybeSingle();
  if (error) throw new Error("Could not read assessment source");
  if (!data) return null;
  const { source } = data;
  return {
    source: {
      provider: source.provider_key,
      fixtureId: source.external_id,
      url: source.source_url,
      text: source.body,
      language: source.language,
      sourceVersion: source.source_version,
    },
    current: readAssessment(source.assessments[0]),
  };
}

export function assessmentStore(
  reader: Client,
  writer: Client,
): AssessmentStore {
  return {
    getSubject: (ownerId, request) =>
      getAssessmentSubject(reader, ownerId, request),
    async record({ ownerId, request, requestId, inputHash, decision }) {
      const { data, error } = await writer
        .rpc("record_assessment", {
          p_owner_id: ownerId,
          p_run_id: request.runId,
          p_conversation_id: request.conversationId,
          p_source_version: request.sourceVersion,
          p_policy_version: decision.policyVersion,
          p_operation_key: request.operationKey,
          p_request_id: requestId,
          p_input_hash: inputHash,
          p_engine: decision.engine,
          p_relevance: decision.relevance,
          p_intent: decision.intent,
          p_eligibility: decision.eligibility,
          p_reason_codes: decision.reasonCodes,
          p_evidence: decision.evidence,
        })
        .single();
      if (error) throw new Error("Could not record assessment");
      if (data.outcome !== "recorded")
        return { code: z.enum(assessmentFailures).parse(data.outcome) };

      const stored = await reader
        .from("assessments")
        .select(assessmentColumns)
        .eq("owner_id", ownerId)
        .eq("id", data.assessment_id)
        .eq("conversation_id", request.conversationId)
        .maybeSingle();
      if (stored.error) throw new Error("Could not read assessment receipt");
      const assessment = readAssessment(stored.data ?? undefined);
      return assessment ? { assessment } : { code: "STALE_SOURCE" };
    },
  };
}
