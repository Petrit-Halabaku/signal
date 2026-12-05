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
  sourceUrl: z.null(),
  text: z.string().max(12_000),
  postedAt: z.iso.datetime({ offset: true }).nullable(),
  language: z.string().max(35).nullable(),
  tags: z.array(z.string().max(160)).max(20),
});

export function isSyntheticFixtureId(value: string) {
  return /^fixture-[a-z0-9_-]{1,504}$/.test(value);
}

export function normalizeSyntheticRecord(record: unknown): SourceRecord | null {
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
    !isSyntheticFixtureId(externalId) ||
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
    sourceUrl: null,
    text,
    postedAt: raw.postedAt ? new Date(raw.postedAt).toISOString() : null,
    language,
    tags: [...new Set(tags.filter((tag) => tag !== null))].sort(),
  };
}
