import { z } from "zod";
import type { ProviderError, ProviderKey } from "./discovery";
import { controls, normalizeTag, type Query } from "./discovery-input";

export type SourceRecord = {
  externalId: string;
  sourceUrl: string | null;
  text: string;
  postedAt: string | null;
  language: string | null;
  tags: string[];
};

export type ProviderPage = { records: SourceRecord[]; nextCursor?: string };

export type SearchProvider = {
  key: ProviderKey;
  // How many records one run may store and how many pages it may request.
  // The defaults (20 results, 2 pages) apply when a provider sets none. The
  // database enforces the same per-provider result limit.
  limits?: { maxResults: number; maxPages: number };
  searchPage(
    input: { query: Query; cursor?: string; limit: number; deadlineAt: number },
    signal: AbortSignal,
  ): Promise<ProviderPage>;
};

export class ProviderFailure extends Error {
  constructor(readonly code: ProviderError) {
    super(code);
  }
}

const sourceInput = z.strictObject({
  externalId: z.string().max(1024),
  sourceUrl: z.string().max(512).nullable(),
  text: z.string().max(12_000),
  postedAt: z.iso.datetime({ offset: true }).nullable(),
  language: z.string().max(35).nullable(),
  tags: z.array(z.string().max(160)).max(20),
});

export function isSyntheticFixtureId(value: string) {
  return /^fixture-[a-z0-9_-]{1,504}$/.test(value);
}

// A Bluesky post's AT URI and its public bsky.app link name the same author
// DID and record key, so the stored link always points at the stored post.
const blueskyUri =
  /^at:\/\/(did:(?:plc|web):[a-z0-9._:%-]{1,200})\/app\.bsky\.feed\.post\/([a-z2-7]{13})$/;

export function blueskyPostUrl(uri: string) {
  const match = blueskyUri.exec(uri);
  return match ? `https://bsky.app/profile/${match[1]}/post/${match[2]}` : null;
}

export function hasValidIdentity(
  provider: string,
  externalId: string,
  sourceUrl: string | null,
) {
  if (provider === "synthetic")
    return isSyntheticFixtureId(externalId) && sourceUrl === null;
  if (provider === "bluesky")
    return sourceUrl !== null && blueskyPostUrl(externalId) === sourceUrl;
  return false;
}

export function normalizeSourceRecord(
  provider: ProviderKey,
  record: unknown,
): SourceRecord | null {
  const parsed = sourceInput.safeParse(record);
  if (!parsed.success) return null;

  const raw = parsed.data;
  const externalId = raw.externalId.trim();
  const text = raw.text
    .replace(/\r\n?/g, "\n")
    .replaceAll("\t", " ")
    .normalize("NFC")
    .trim();
  const language = raw.language?.trim().toLowerCase() ?? null;
  const tags = raw.tags.map(normalizeTag);

  if (
    !hasValidIdentity(provider, externalId, raw.sourceUrl) ||
    !text ||
    [...text].length > 4000 ||
    controls.test(text.replaceAll("\n", "")) ||
    (language !== null && !/^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/.test(language)) ||
    tags.some((tag) => tag === null) ||
    new Set(tags).size > 10
  ) {
    return null;
  }

  return {
    externalId,
    sourceUrl: raw.sourceUrl,
    text,
    postedAt: raw.postedAt ? new Date(raw.postedAt).toISOString() : null,
    language,
    tags: [...new Set(tags.filter((tag) => tag !== null))].sort(),
  };
}
