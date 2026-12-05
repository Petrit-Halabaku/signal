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
import { getOperator } from "../../server/auth/session";
import {
  discoveryStore,
  serviceClient,
} from "../../server/persistence/discovery";
import { syntheticProvider } from "../../server/providers/synthetic";

export async function submitDiscovery(
  _previous: Issue | null,
  formData: FormData,
): Promise<Issue | null> {
  const issue = (code: ErrorCode): Issue => ({
    code,
    message: issueMessages[code],
    requestId: randomUUID(),
  });
  const session = await getOperator();
  if (session.status !== "ready")
    return issue(
      session.status === "signed-out" ? "UNAUTHENTICATED" : "UNAVAILABLE",
    );
  const writer = serviceClient();
  if (!writer) return issue("UNAVAILABLE");

  if (!(formData instanceof FormData)) return issue("INVALID_INPUT");
  const fields = [...formData.entries()].filter(
    ([key]) => !key.startsWith("$ACTION_"),
  );
  if (new Set(fields.map(([key]) => key)).size !== fields.length)
    return issue("INVALID_INPUT");
  const result = await startDiscovery(
    session.actor,
    Object.fromEntries(fields),
    {
      store: discoveryStore(session.client, writer),
      providers: { synthetic: syntheticProvider },
    },
  );
  if (!result.ok) return result.error;

  revalidatePath("/history");
  redirect(`/discovery/${result.data.id}`);
}
