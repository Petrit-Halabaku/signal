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
// AT URI, public link, text, language and hashtags are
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

// Common English function words. An untagged post counts as English when at
// least three of its words are listed and they make up a fifth of the words.
const englishWords = new Set(
  (
    "a an and are as at be but by can do does for from has have how i if in " +
    "is it its me my not of on or our should so that the their there they " +
    "this to was we what when which who why will with would you your"
  ).split(" "),
);

export function looksEnglish(text: string) {
  const words = text.toLowerCase().match(/\p{L}+/gu) ?? [];
  const hits = words.filter((word) => englishWords.has(word)).length;
  return hits >= 3 && hits / words.length >= 0.2;
}

// D-46: the author's app sets `langs`, often not at all. An English tag
// anywhere in the list counts; with no tags the text is checked instead.
export function postLanguage(langs: string[] | undefined, text: string) {
  const tags = (langs ?? [])
    .map((tag) => tag.toLowerCase())
    .filter((tag) => /^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/.test(tag));
  const english = tags.find((tag) => /^en(?:-|$)/.test(tag));
  if (english) return english;
  if (tags.length > 0) return tags[0];
  return (langs ?? []).length === 0 && looksEnglish(text) ? "en" : null;
}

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

// Where a post sits in the "latest" order: Bluesky sorts by the earlier of
// its creation and indexing times.
const sortTime = z.object({
  indexedAt: z.string().optional(),
  record: z.object({ createdAt: z.string().optional() }),
});

function oldestSortTime(posts: unknown[]) {
  let oldest = Number.POSITIVE_INFINITY;
  for (const value of posts) {
    const parsed = sortTime.safeParse(value);
    if (!parsed.success) continue;
    const times = [parsed.data.indexedAt, parsed.data.record.createdAt]
      .map((time) => (time ? Date.parse(time) : Number.NaN))
      .filter((time) => Number.isFinite(time));
    if (times.length > 0) oldest = Math.min(oldest, ...times);
  }
  return Number.isFinite(oldest) ? new Date(oldest).toISOString() : null;
}

// SIGNAL's own page token: the next page is every match older than this
// instant. The token never comes from the network or the browser.
const untilCursor = /^until:(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z)$/;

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
  const language = postLanguage(record.langs, text);

  return {
    externalId: uri,
    sourceUrl,
    text,
    postedAt,
    language,
    tags: [...new Set(tags)].slice(0, 10),
  };
}

export const blueskyProvider: SearchProvider = {
  key: "bluesky",
  // Up to 100 posts per request and 3 requests per search, stored up to 100.
  // The public AppView refuses its own cursor without an account (403) but
  // accepts an `until` time filter, so SIGNAL pages back in time with it.
  limits: { maxResults: 100, maxPages: 3 },
  async searchPage({ query, cursor, limit, deadlineAt }, signal) {
    signal.throwIfAborted();
    if (Date.now() >= deadlineAt) throw new ProviderFailure("PROVIDER_TIMEOUT");
    const until = cursor === undefined ? null : untilCursor.exec(cursor)?.[1];
    if (
      until === undefined ||
      (until !== null && Number.isNaN(Date.parse(until))) ||
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > 100
    )
      throw new ProviderFailure("PROVIDER_FAILED");

    // The AppView rejects a hashtag-only query together with a time filter
    // (HTTP 400), so such a query is sent as plain words; the tag filter
    // below still requires the hashtag itself.
    const params = new URLSearchParams({
      q: query.terms.length > 0 ? query.text : query.tags.join(" "),
      sort: "latest",
      limit: String(limit),
    });
    for (const tag of query.tags) params.append("tag", tag);
    if (until) params.set("until", until);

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
    const oldest = oldestSortTime(body.data.posts);
    return {
      records,
      nextCursor: oldest && oldest !== until ? `until:${oldest}` : undefined,
    };
  },
};

export function blueskyEnabled() {
  return process.env.SIGNAL_BLUESKY_DISCOVERY === "enabled";
}
