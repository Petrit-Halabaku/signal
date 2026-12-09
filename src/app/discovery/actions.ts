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
import { startDiscovery } from "../../features/discovery/start-discovery";
import { assessConversation } from "../../features/assessment/assess-conversation";
import { generateDraft } from "../../features/review/generate-draft";
import {
  configuredDraftAdapter,
  configuredLiveReview,
} from "../../server/ai/draft-engine";
import { assessFixture } from "../../server/ai/fixture-assessment";
import { assessRules } from "../../server/ai/rules-assessment";
import { getOperator } from "../../server/auth/session";
import { assessmentStore } from "../../server/persistence/assessment";
import { draftStore } from "../../server/persistence/draft";
import {
  discoveryStore,
  serviceClient,
} from "../../server/persistence/discovery";
import {
  blueskyEnabled,
  blueskyProvider,
} from "../../server/providers/bluesky";
import { syntheticProvider } from "../../server/providers/synthetic";
import { formInput, versionField } from "../_actions/form-input";

function issue(code: ErrorCode): Issue {
  return { code, message: issueMessages[code], requestId: randomUUID() };
}

function sourceInput(
  formData: FormData,
): Record<string, FormDataEntryValue | number> | null {
  const input = formInput(formData);
  const sourceVersion = versionField(input?.sourceVersion);
  return input && sourceVersion !== null ? { ...input, sourceVersion } : null;
}

export async function submitDiscovery(
  _previous: Issue | null,
  formData: FormData,
): Promise<Issue | null> {
  const session = await getOperator();
  if (session.status !== "ready")
    return issue(
      session.status === "signed-out" ? "UNAUTHENTICATED" : "UNAVAILABLE",
    );
  const writer = serviceClient();
  if (!writer) return issue("UNAVAILABLE");

  const input = formInput(formData);
  if (!input) return issue("INVALID_INPUT");
  const result = await startDiscovery(session.actor, input, {
    store: discoveryStore(session.client, writer),
    providers: {
      synthetic: syntheticProvider,
      ...(blueskyEnabled() && { bluesky: blueskyProvider }),
    },
  });
  if (!result.ok) return result.error;

  revalidatePath("/history");
  redirect(`/discovery/${result.data.id}`);
}

export async function submitAssessment(
  _previous: Issue | null,
  formData: FormData,
): Promise<Issue | null> {
  const session = await getOperator();
  if (session.status !== "ready")
    return issue(
      session.status === "signed-out" ? "UNAUTHENTICATED" : "UNAVAILABLE",
    );
  const writer = serviceClient();
  if (!writer) return issue("UNAVAILABLE");

  const input = sourceInput(formData);
  if (!input) return issue("INVALID_INPUT");
  const result = await assessConversation(session.actor, input, {
    store: assessmentStore(session.client, writer),
    adapter: assessFixture,
    liveAdapter: blueskyEnabled() ? assessRules : undefined,
    liveReview: blueskyEnabled() ? configuredLiveReview() : undefined,
  });
  if (!result.ok) return result.error;

  revalidatePath(`/discovery/${String(input.runId).toLowerCase()}`);
  return null;
}

export type DraftFormState = { issue: Issue | null; operationKey: string };

export async function submitDraft(
  _previous: DraftFormState,
  formData: FormData,
): Promise<DraftFormState> {
  const input = sourceInput(formData);
  const operationKey = uuid.safeParse(input?.operationKey).data ?? randomUUID();
  const reject = (code: ErrorCode) => ({ issue: issue(code), operationKey });
  const session = await getOperator();
  if (session.status !== "ready")
    return reject(
      session.status === "signed-out" ? "UNAUTHENTICATED" : "UNAVAILABLE",
    );
  const writer = serviceClient();
  if (!writer) return reject("UNAVAILABLE");
  if (!input) return reject("INVALID_INPUT");

  const result = await generateDraft(session.actor, input, {
    store: draftStore(session.client, writer),
    adapter: configuredDraftAdapter(),
  });
  if (!result.ok) {
    const deliberateRetry = [
      "AI_FAILED",
      "INVALID_OUTPUT",
      "UNSAFE_DRAFT",
    ].includes(result.error.code);
    return {
      issue: result.error,
      operationKey: deliberateRetry ? randomUUID() : operationKey,
    };
  }

  revalidatePath(`/discovery/${String(input.runId).toLowerCase()}`);
  revalidatePath("/review");
  redirect(`/review?${new URLSearchParams({ draft: result.data.id })}`);
}
