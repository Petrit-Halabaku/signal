"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  issueMessages,
  type ErrorCode,
  type Issue,
} from "../../domain/discovery";
import { uuid } from "../../domain/discovery-input";
import { regenerateDraft } from "../../features/review/generate-draft";
import { reviewDraft } from "../../features/review/review-draft";
import { configuredDraftAdapter } from "../../server/ai/draft-engine";
import { getOperator } from "../../server/auth/session";
import { serviceClient } from "../../server/persistence/discovery";
import { draftStore, reviewStore } from "../../server/persistence/draft";
import { formInput, versionField } from "../_actions/form-input";

export type ReviewFormState = { issue: Issue | null; operationKey: string };

export async function submitReview(
  _previous: ReviewFormState,
  formData: FormData,
): Promise<ReviewFormState> {
  const input = formInput(formData);
  const operationKey = uuid.safeParse(input?.operationKey).data ?? randomUUID();
  const reject = (code: ErrorCode) => ({
    issue: { code, message: issueMessages[code], requestId: randomUUID() },
    operationKey,
  });
  const session = await getOperator();
  if (session.status !== "ready")
    return reject(
      session.status === "signed-out" ? "UNAUTHENTICATED" : "UNAVAILABLE",
    );
  const writer = serviceClient();
  if (!writer) return reject("UNAVAILABLE");
  const expectedRevision = versionField(input?.expectedRevision);
  if (!input || expectedRevision === null) return reject("INVALID_INPUT");

  const { action, ...fields } = input;
  const { actor, client } = session;
  const result =
    action === "regenerate"
      ? await regenerateDraft(
          actor,
          { ...fields, expectedRevision },
          {
            store: draftStore(client, writer),
            adapter: configuredDraftAdapter(),
          },
        )
      : await reviewDraft(
          actor,
          {
            ...fields,
            action,
            expectedRevision,
            ...(fields.reviewAttested === "true" && { reviewAttested: true }),
          },
          reviewStore(client, writer),
        );
  if (!result.ok) {
    const retry =
      action === "regenerate" &&
      ["AI_FAILED", "INVALID_OUTPUT", "UNSAFE_DRAFT"].includes(
        result.error.code,
      );
    return {
      issue: result.error,
      operationKey: retry ? randomUUID() : operationKey,
    };
  }

  revalidatePath("/review");
  revalidatePath("/discovery/[runId]", "page");
  const query =
    "outcome" in result.data
      ? { draft: result.data.draftId, state: result.data.outcome }
      : { draft: result.data.id, state: result.data.state };
  redirect(`/review?${new URLSearchParams(query)}`);
}
