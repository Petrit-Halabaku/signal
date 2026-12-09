import type { ProviderError } from "../../domain/discovery";
import type { Query } from "../../domain/discovery-input";
import {
  normalizeSourceRecord,
  ProviderFailure,
  type SearchProvider,
  type SourceRecord,
} from "../../domain/provider";

const defaultLimits = { maxResults: 20, maxPages: 2 };
const pageTimeoutMs = 4_000;
const budgetMs = 12_000;

export type DiscoveryResults = {
  records: SourceRecord[];
  duplicateCount: number;
  invalidCount: number;
  errorCode: ProviderError | null;
};

async function fetchPage(
  provider: SearchProvider,
  input: Parameters<SearchProvider["searchPage"]>[0],
) {
  const remaining = Math.min(pageTimeoutMs, input.deadlineAt - Date.now());
  if (remaining <= 0) throw new ProviderFailure("PROVIDER_TIMEOUT");

  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      const error = new ProviderFailure("PROVIDER_TIMEOUT");
      reject(error);
      controller.abort(error);
    }, remaining);
  });

  try {
    return await Promise.race([
      provider.searchPage(input, controller.signal),
      timeout,
    ]);
  } finally {
    clearTimeout(timer);
  }
}

export async function collectResults(
  provider: SearchProvider,
  query: Query,
): Promise<DiscoveryResults> {
  const deadlineAt = Date.now() + budgetMs;
  const found = new Map<string, SourceRecord>();
  const { maxResults: maximumResults, maxPages: maximumPages } =
    provider.limits ?? defaultLimits;
  let cursor: string | undefined;
  let retryAvailable = true;
  let duplicateCount = 0;
  let invalidCount = 0;
  let errorCode: ProviderError | null = null;

  for (let pageIndex = 0; pageIndex < maximumPages;) {
    try {
      const page = await fetchPage(provider, {
        query,
        cursor,
        limit: maximumResults,
        deadlineAt,
      });
      if (
        !Array.isArray(page?.records) ||
        page.records.length > maximumResults
      ) {
        throw new ProviderFailure("PROVIDER_FAILED");
      }

      for (const raw of page.records) {
        const record = normalizeSourceRecord(provider.key, raw);
        if (!record) invalidCount += 1;
        else if (found.has(record.externalId)) duplicateCount += 1;
        else found.set(record.externalId, record);
        if (found.size === maximumResults) break;
      }

      if (found.size === maximumResults || page.nextCursor === undefined) break;
      if (
        typeof page.nextCursor !== "string" ||
        !page.nextCursor ||
        page.nextCursor.length > 512 ||
        page.nextCursor === cursor
      ) {
        errorCode = "PROVIDER_FAILED";
        break;
      }
      cursor = page.nextCursor;
      pageIndex += 1;
    } catch (error) {
      const code =
        error instanceof ProviderFailure ? error.code : "PROVIDER_FAILED";
      if (
        retryAvailable &&
        (code === "PROVIDER_FAILED" || code === "PROVIDER_TIMEOUT") &&
        Date.now() < deadlineAt
      ) {
        retryAvailable = false;
        continue;
      }
      errorCode = code;
      break;
    }
  }

  return {
    records: [...found.values()],
    duplicateCount,
    invalidCount,
    errorCode: errorCode ?? (invalidCount > 0 ? "PROVIDER_FAILED" : null),
  };
}
