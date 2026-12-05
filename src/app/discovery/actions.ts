"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  issueMessages,
  type ErrorCode,
  type Issue,
} from "../../domain/discovery";
import { startDiscovery } from "../../features/discovery/start-discovery";
import { assessConversation } from "../../features/assessment/assess-conversation";
import { assessFixture } from "../../server/ai/fixture-assessment";
import { getOperator } from "../../server/auth/session";
import { assessmentStore } from "../../server/persistence/assessment";
import {
  discoveryStore,
  serviceClient,
} from "../../server/persistence/discovery";
import { syntheticProvider } from "../../server/providers/synthetic";

function issue(code: ErrorCode): Issue {
  return { code, message: issueMessages[code], requestId: randomUUID() };
}

function formInput(formData: FormData) {
  if (!(formData instanceof FormData)) return null;
  const fields = [...formData.entries()].filter(
    ([key]) => !key.startsWith("$ACTION_"),
  );
  return new Set(fields.map(([key]) => key)).size === fields.length
    ? Object.fromEntries(fields)
    : null;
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
    providers: { synthetic: syntheticProvider },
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

  const input = formInput(formData);
  if (
    !input ||
    typeof input.sourceVersion !== "string" ||
    !/^[1-9]\d{0,9}$/.test(input.sourceVersion)
  ) {
    return issue("INVALID_INPUT");
  }
  const result = await assessConversation(
    session.actor,
    { ...input, sourceVersion: Number(input.sourceVersion) },
    {
      store: assessmentStore(session.client, writer),
      adapter: assessFixture,
    },
  );
  if (!result.ok) return result.error;

  revalidatePath(`/discovery/${String(input.runId).toLowerCase()}`);
  return null;
}
