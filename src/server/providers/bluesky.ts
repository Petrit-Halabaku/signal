import "server-only";
import { z } from "zod";
import { normalizeTag } from "../../domain/discovery-input";
import {
  blueskyPostUrl,
  ProviderFailure,
  type SearchProvider,
  type SourceRecord,
} from "../../domain/provider";

// Read-only search of public Bluesky posts through the public AppView
// (L2-01, D-38). No account, token or write call is involved. Only the post's
// AT URI, public link, text, creation time, first language and hashtags are
// kept: author handles, names, avatars, counts and embeds are dropped here.
const endpoint = "https://api.bsky.app/xrpc/app.bsky.feed.searchPosts";

// Posts the network itself labels for hiding or adult content are skipped.
const blockedLabels = new Set([
  "!hide",
  "!warn",
  "porn",
  "sexual",
  "nudity",
  "graphic-media",
  "gore",
]);

const post = z.object({
  uri: z.string(),
  record: z.object({
    text: z.string(),
    createdAt: z.string().optional(),
    langs: z.array(z.string()).optional(),
    tags: z.array(z.string()).optional(),
    facets: z
      .array(
        z.object({
          features: z.array(
            z.object({ $type: z.string(), tag: z.string().optional() }),
          ),
        }),
      )
      .optional(),
  }),
  labels: z.array(z.object({ val: z.string() })).optional(),
});

const response = z.object({
  posts: z.array(z.unknown()),
});

function toRecord(value: unknown): SourceRecord | null {
  const parsed = post.safeParse(value);
  if (!parsed.success) return null;
  const { uri, record, labels = [] } = parsed.data;
  if (labels.some(({ val }) => blockedLabels.has(val))) return null;

  const sourceUrl = blueskyPostUrl(uri);
  // Format and invisible characters are removed rather than failing the post.
  const text = record.text.replace(/[\p{Cc}\p{Cf}]/gu, (character) =>
    character === "\n" ? character : "",
  );
  if (!sourceUrl || !text.trim()) return null;

  const tags = [
    ...(record.tags ?? []),
    ...(record.facets ?? []).flatMap(({ features }) =>
      features
        .filter(({ $type }) => $type === "app.bsky.richtext.facet#tag")
        .map(({ tag }) => tag ?? ""),
    ),
  ]
    .map((tag) => normalizeTag(tag))
    .filter((tag): tag is string => tag !== null);
  const postedAt =
    record.createdAt && !Number.isNaN(Date.parse(record.createdAt))
      ? new Date(record.createdAt).toISOString()
      : null;
  const language = record.langs?.[0]?.toLowerCase() ?? null;

  return {
    externalId: uri,
    sourceUrl,
    text,
    postedAt,
    language:
      language && /^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/.test(language)
        ? language
        : null,
    tags: [...new Set(tags)].slice(0, 10),
  };
}

export const blueskyProvider: SearchProvider = {
  key: "bluesky",
  // The public AppView answers the first page without an account but refuses
  // a cursor with 403, so a search is one request of at most 20 posts.
  async searchPage({ query, cursor, limit, deadlineAt }, signal) {
    signal.throwIfAborted();
    if (Date.now() >= deadlineAt) throw new ProviderFailure("PROVIDER_TIMEOUT");
    if (
      cursor !== undefined ||
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > 20
    )
      throw new ProviderFailure("PROVIDER_FAILED");

    const params = new URLSearchParams({
      q: query.text,
      sort: "latest",
      limit: String(limit),
    });
    for (const tag of query.tags) params.append("tag", tag);

    let reply: Response;
    try {
      reply = await fetch(`${endpoint}?${params}`, {
        signal,
        cache: "no-store",
        redirect: "error",
        headers: { accept: "application/json" },
      });
    } catch (error) {
      if (error instanceof ProviderFailure) throw error;
      throw new ProviderFailure(
        signal.aborted ? "PROVIDER_TIMEOUT" : "PROVIDER_FAILED",
      );
    }

    if (reply.status === 429)
      throw new ProviderFailure("PROVIDER_RATE_LIMITED");
    if (reply.status === 401 || reply.status === 403)
      throw new ProviderFailure("PROVIDER_AUTH");
    if (!reply.ok) throw new ProviderFailure("PROVIDER_FAILED");

    const body = response.safeParse(await reply.json().catch(() => null));
    if (!body.success) throw new ProviderFailure("PROVIDER_FAILED");

    const records = body.data.posts
      .map(toRecord)
      .filter((record): record is SourceRecord => record !== null)
      .slice(0, limit);
    return { records };
  },
};

export function blueskyEnabled() {
  return process.env.SIGNAL_BLUESKY_DISCOVERY === "enabled";
}
