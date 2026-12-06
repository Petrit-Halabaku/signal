import { logConflict } from "../log-conflict";
import { createHash, randomUUID } from "node:crypto";
import {
  issueMessages,
  type ErrorCode,
  type Result,
  type Run,
} from "../../domain/discovery";
import {
  discoveryInput,
  type DiscoveryInput,
} from "../../domain/discovery-input";
import type { SearchProvider } from "../../domain/provider";
import { collectResults, type DiscoveryResults } from "./collect-results";

export const reservationErrors = [
  "INVALID_INPUT",
  "NOT_FOUND",
  "CONFLICT",
  "BUSY",
  "RATE_LIMITED",
] as const;
export type Reservation =
  | { outcome: "reserved" | "replayed"; runId: string }
  | {
      outcome: "rejected";
      code: (typeof reservationErrors)[number];
      retryAfterSeconds?: number;
    };

export type DiscoveryStore = {
  reserve(input: {
    ownerId: string;
    provider: SearchProvider["key"];
    queryText: string;
    operationKey: string;
    inputHash: string;
    requestId: string;
    retryOf?: string;
  }): Promise<Reservation>;
  finish(
    input: DiscoveryResults & {
      ownerId: string;
      runId: string;
      requestId: string;
    },
  ): Promise<void>;
  getRun(ownerId: string, runId: string): Promise<Run | null>;
};

const fingerprint = (input: DiscoveryInput) =>
  createHash("sha256")
    .update(
      JSON.stringify([input.provider, input.query.text, input.retryOf ?? null]),
    )
    .digest("hex");

export async function startDiscovery(
  actor: { id: string } | null,
  input: unknown,
  {
    store,
    providers,
  }: {
    store: DiscoveryStore;
    providers: Partial<Record<DiscoveryInput["provider"], SearchProvider>>;
  },
): Promise<Result<Run>> {
  const requestId = randomUUID();
  function fail(
    code: ErrorCode,
    fields: {
      field?: string;
      message?: string;
      retryAfterSeconds?: number;
    } = {},
  ): Result<Run> {
    logConflict("discovery", code, requestId);
    return {
      ok: false,
      error: { code, message: issueMessages[code], requestId, ...fields },
    };
  }

  if (!actor) return fail("UNAUTHENTICATED");
  const parsed = discoveryInput.safeParse(input);
  if (!parsed.success) {
    const queryIssue = parsed.error.issues.find(
      (issue) => issue.path[0] === "query",
    );
    return fail(
      "INVALID_INPUT",
      queryIssue
        ? {
            field: "query",
            message:
              queryIssue.code === "custom"
                ? queryIssue.message
                : "Enter a valid search query.",
          }
        : {},
    );
  }

  const { provider, query, operationKey, retryOf } = parsed.data;
  const adapter = providers[provider];
  if (!adapter || adapter.key !== provider) return fail("PROVIDER_DISABLED");

  try {
    const reservation = await store.reserve({
      ownerId: actor.id,
      provider: adapter.key,
      queryText: query.text,
      operationKey,
      inputHash: fingerprint(parsed.data),
      requestId,
      retryOf,
    });
    if (reservation.outcome === "rejected") {
      return fail(reservation.code, {
        retryAfterSeconds: reservation.retryAfterSeconds,
      });
    }

    const { runId } = reservation;
    if (reservation.outcome === "reserved") {
      const results = await collectResults(adapter, query);
      await store.finish({ ownerId: actor.id, runId, requestId, ...results });
    }

    const run = await store.getRun(actor.id, runId);
    if (!run) return fail("NOT_FOUND");

    if (reservation.outcome === "reserved") {
      console.info(
        JSON.stringify({
          action: "discovery.finished",
          requestId,
          runId,
          provider,
          status: run.status,
          code: run.errorCode,
          resultCount: run.resultCount,
          duplicateCount: run.duplicateCount,
          invalidCount: run.invalidCount,
          expiredSourceCount: run.expiredSourceCount,
          durationMs:
            run.finishedAt === null
              ? null
              : Date.parse(run.finishedAt) - Date.parse(run.startedAt),
        }),
      );
    }
    return { ok: true, data: run };
  } catch {
    console.warn(
      JSON.stringify({
        action: "discovery.unavailable",
        requestId,
        provider,
        code: "UNAVAILABLE",
      }),
    );
    return fail("UNAVAILABLE");
  }
}
