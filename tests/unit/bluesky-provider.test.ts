import { afterEach, describe, expect, it, vi } from "vitest";
import { searchQuery } from "../../src/domain/discovery-input";
import {
  blueskyPostUrl,
  normalizeSourceRecord,
  ProviderFailure,
} from "../../src/domain/provider";
import { collectResults } from "../../src/features/discovery/collect-results";

vi.mock("server-only", () => ({}));
const { blueskyEnabled, blueskyProvider } =
  await import("../../src/server/providers/bluesky");

// Every post below is fictional. The DIDs and record keys are made up and
// only follow the public formats; no real account or post is referenced.
const did = "did:plc:fictionalsignal0001";
const uri = (rkey: string) => `at://${did}/app.bsky.feed.post/${rkey}`;
const query = searchQuery.parse("term #lifeinsurance");
const input = () => ({
  query,
  limit: 20,
  deadlineAt: Date.now() + 5_000,
});

function post(rkey: string, overrides: Record<string, unknown> = {}) {
  return {
    uri: uri(rkey),
    cid: "bafyfictional",
    author: { did, handle: "fictional.example", displayName: "Fictional" },
    record: {
      $type: "app.bsky.feed.post",
      text: "Synthetic test: how long should a term policy be? #LifeInsurance",
      createdAt: "2026-12-08T10:00:00.000Z",
      langs: ["en"],
      facets: [
        {
          index: { byteStart: 50, byteEnd: 64 },
          features: [
            { $type: "app.bsky.richtext.facet#tag", tag: "LifeInsurance" },
          ],
        },
      ],
    },
    likeCount: 3,
    labels: [],
    ...overrides,
  };
}

function reply(body: unknown, status = 200) {
  return vi.spyOn(globalThis, "fetch").mockResolvedValue(
    new Response(JSON.stringify(body), {
      status,
      headers: { "content-type": "application/json" },
    }),
  );
}

afterEach(() => {
  vi.restoreAllMocks();
  delete process.env.SIGNAL_BLUESKY_DISCOVERY;
});

describe("Bluesky discovery adapter", () => {
  it("is off unless the owner switch is set exactly", () => {
    expect(blueskyEnabled()).toBe(false);
    process.env.SIGNAL_BLUESKY_DISCOVERY = "true";
    expect(blueskyEnabled()).toBe(false);
    process.env.SIGNAL_BLUESKY_DISCOVERY = "enabled";
    expect(blueskyEnabled()).toBe(true);
  });

  it("sends one read-only search and keeps only the allowed fields", async () => {
    const fetch = reply({ posts: [post("3lfictional2a")], cursor: "next-1" });
    const page = await blueskyProvider.searchPage(
      input(),
      new AbortController().signal,
    );

    const [url, init] = fetch.mock.calls[0];
    const sent = new URL(String(url));
    expect(sent.origin + sent.pathname).toBe(
      "https://api.bsky.app/xrpc/app.bsky.feed.searchPosts",
    );
    expect(Object.fromEntries(sent.searchParams)).toEqual({
      q: "term #lifeinsurance",
      sort: "latest",
      limit: "20",
      tag: "lifeinsurance",
    });
    expect(init).toMatchObject({ redirect: "error", cache: "no-store" });
    expect(init?.method ?? "GET").toBe("GET");
    expect(page).toEqual({
      records: [
        {
          externalId: uri("3lfictional2a"),
          sourceUrl: `https://bsky.app/profile/${did}/post/3lfictional2a`,
          text: "Synthetic test: how long should a term policy be? #LifeInsurance",
          postedAt: "2026-12-08T10:00:00.000Z",
          language: "en",
          tags: ["lifeinsurance"],
        },
      ],
      nextCursor: "until:2026-12-08T10:00:00.000Z",
    });
    expect(JSON.stringify(page)).not.toMatch(/fictional\.example|likeCount/);
  });

  it("drops moderated, empty and malformed posts and strips invisible characters", async () => {
    reply({
      posts: [
        post("3lfictional2b", { labels: [{ val: "porn" }] }),
        post("3lfictional2c", {
          record: { text: "  ", createdAt: "2026-12-08T10:00:00Z" },
        }),
        { uri: "https://example.com/not-a-post", record: { text: "x" } },
        post("3lfictional2d", {
          record: { text: "Term​ life‍ question", langs: ["EN-gb"] },
        }),
      ],
    });
    const { records, nextCursor } = await blueskyProvider.searchPage(
      input(),
      new AbortController().signal,
    );
    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({
      text: "Term life question",
      language: "en-gb",
      postedAt: null,
      tags: [],
    });
    expect(nextCursor).toBe("until:2026-12-08T10:00:00.000Z");
  });

  it.each([
    [429, "PROVIDER_RATE_LIMITED"],
    [403, "PROVIDER_AUTH"],
    [500, "PROVIDER_FAILED"],
  ])("maps HTTP %i to %s", async (status, code) => {
    reply({ error: "x" }, status);
    await expect(
      blueskyProvider.searchPage(input(), new AbortController().signal),
    ).rejects.toEqual(new ProviderFailure(code as never));
  });

  it("rejects a response that is not a post list", async () => {
    reply({ unexpected: true });
    await expect(
      blueskyProvider.searchPage(input(), new AbortController().signal),
    ).rejects.toBeInstanceOf(ProviderFailure);
  });

  it.each([
    ["a cursor SIGNAL did not issue", { cursor: "next-1" }],
    ["an invalid instant", { cursor: "until:2026-13-40T99:00:00.000Z" }],
    ["more than 100 posts", { limit: 101 }],
  ])("refuses %s before any request", async (_case, overrides) => {
    const fetch = reply({ posts: [] });
    await expect(
      blueskyProvider.searchPage(
        { ...input(), ...overrides },
        new AbortController().signal,
      ),
    ).rejects.toEqual(new ProviderFailure("PROVIDER_FAILED"));
    expect(fetch).not.toHaveBeenCalled();
  });

  it("pages back in time with until, taking the earlier of indexed and created times", async () => {
    const fetch = reply({
      posts: [
        post("3lfictional2g", { indexedAt: "2026-12-07T09:00:00.000Z" }),
        post("3lfictional2h", { indexedAt: "2026-12-08T12:00:00.000Z" }),
      ],
    });
    const page = await blueskyProvider.searchPage(
      { ...input(), limit: 100, cursor: "until:2026-12-09T00:00:00.000Z" },
      new AbortController().signal,
    );
    const sent = new URL(String(fetch.mock.calls[0][0]));
    expect(sent.searchParams.get("until")).toBe("2026-12-09T00:00:00.000Z");
    expect(sent.searchParams.get("limit")).toBe("100");
    expect(sent.searchParams.has("cursor")).toBe(false);
    expect(page.nextCursor).toBe("until:2026-12-07T09:00:00.000Z");
  });

  it("stores at most 100 posts over at most three requests", async () => {
    const rkey = (n: number) =>
      `3lfictional${"abcdefghijklmnopqrstuvwxyz234567"[Math.floor(n / 32)]}${"abcdefghijklmnopqrstuvwxyz234567"[n % 32]}`;
    const batch = (from: number) => ({
      posts: Array.from({ length: 60 }, (_, index) =>
        post(rkey(from + index), {
          record: {
            text: "Synthetic test question about term life insurance?",
            createdAt: new Date(
              Date.UTC(2026, 11, 8) - (from + index) * 60_000,
            ).toISOString(),
          },
        }),
      ),
    });
    const fetch = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (url) => {
        const call = fetch.mock.calls.length - 1;
        expect(new URL(String(url)).searchParams.has("until")).toBe(call > 0);
        return Response.json(batch(call * 60));
      });
    const output = await collectResults(blueskyProvider, query);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(output.records).toHaveLength(100);
    expect(output).toMatchObject({ invalidCount: 0, errorCode: null });
  });

  it("collects through the shared pipeline until a page comes back empty with live identities intact", async () => {
    const fetch = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        Response.json({
          posts: [
            post("3lfictional2e"),
            post("3lfictional2e"),
            post("3lfictional2f"),
          ],
          cursor: "ignored",
        }),
      )
      .mockResolvedValueOnce(Response.json({ posts: [] }));
    const output = await collectResults(blueskyProvider, query);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(output).toMatchObject({
      duplicateCount: 1,
      invalidCount: 0,
      errorCode: null,
    });
    expect(output.records.map(({ externalId }) => externalId)).toEqual([
      uri("3lfictional2e"),
      uri("3lfictional2f"),
    ]);
  });
});

describe("live source identity", () => {
  it("derives the public link only from a valid post URI", () => {
    expect(blueskyPostUrl(uri("3lfictional2a"))).toBe(
      `https://bsky.app/profile/${did}/post/3lfictional2a`,
    );
    expect(blueskyPostUrl(`at://${did}/app.bsky.feed.like/3lfictional2a`)).toBe(
      null,
    );
    expect(blueskyPostUrl("fixture-term-length")).toBe(null);
  });

  it("refuses a record whose link does not match its URI or provider", () => {
    const record = {
      externalId: uri("3lfictional2a"),
      sourceUrl: `https://bsky.app/profile/${did}/post/3lfictional2a`,
      text: "Synthetic test question",
      postedAt: null,
      language: null,
      tags: [],
    };
    expect(normalizeSourceRecord("bluesky", record)).not.toBeNull();
    expect(
      normalizeSourceRecord("bluesky", {
        ...record,
        sourceUrl: "https://example.com/phish",
      }),
    ).toBeNull();
    expect(normalizeSourceRecord("synthetic", record)).toBeNull();
    expect(
      normalizeSourceRecord("bluesky", {
        ...record,
        externalId: "fixture-term-length",
        sourceUrl: null,
      }),
    ).toBeNull();
  });
});

describe("live sources stay out of assessment", () => {
  it("refuses a Bluesky source when no live adapter is passed (switch off)", async () => {
    const { assessConversation } =
      await import("../../src/features/assessment/assess-conversation");
    const record = vi.fn();
    const adapter = vi.fn();
    const result = await assessConversation(
      { id: "8f0d9a52-0a4f-4f37-9df6-3c3c1f3f0b11" },
      {
        runId: "1d5c4e0a-2a6b-4f57-8f43-5a1d1e2c3b4a",
        conversationId: "2e6d5f1b-3b7c-4a68-9a54-6b2e2f3d4c5b",
        sourceVersion: 1,
        operationKey: "3f7e6a2c-4c8d-4b79-8b65-7c3f3a4e5d6c",
      },
      {
        adapter,
        store: {
          getSubject: async () => ({
            source: {
              provider: "bluesky",
              fixtureId: uri("3lfictional2a"),
              url: `https://bsky.app/profile/${did}/post/3lfictional2a`,
              text: "Synthetic test question about term life insurance",
              language: "en",
              sourceVersion: 1,
            },
            current: null,
          }),
          record,
        },
      },
    );
    expect(result).toMatchObject({
      ok: false,
      error: { code: "PROVIDER_DISABLED" },
    });
    expect(adapter).not.toHaveBeenCalled();
    expect(record).not.toHaveBeenCalled();
  });
});

describe("Bluesky switch off", () => {
  it("refuses a Bluesky search with no network call and no reservation", async () => {
    const { startDiscovery } =
      await import("../../src/features/discovery/start-discovery");
    const { syntheticProvider } =
      await import("../../src/server/providers/synthetic");
    const fetch = vi.spyOn(globalThis, "fetch");
    const reserve = vi.fn();
    const result = await startDiscovery(
      { id: "8f0d9a52-0a4f-4f37-9df6-3c3c1f3f0b11" },
      {
        provider: "bluesky",
        query: "term #lifeinsurance",
        operationKey: "3f7e6a2c-4c8d-4b79-8b65-7c3f3a4e5d6c",
      },
      {
        // The server action passes Bluesky only when the switch is on.
        providers: { synthetic: syntheticProvider },
        store: { reserve, finish: vi.fn(), getRun: vi.fn() },
      },
    );
    expect(result).toMatchObject({
      ok: false,
      error: { code: "PROVIDER_DISABLED" },
    });
    expect(reserve).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe("rule-based assessment of live posts", () => {
  const liveSource = (
    text: string,
    overrides: Record<string, unknown> = {},
  ) => ({
    provider: "bluesky",
    fixtureId: uri("3lfictional2a"),
    url: `https://bsky.app/profile/${did}/post/3lfictional2a`,
    text,
    language: "en",
    sourceVersion: 1,
    ...overrides,
  });

  async function assess(source: ReturnType<typeof liveSource>) {
    const { assessConversation } =
      await import("../../src/features/assessment/assess-conversation");
    const { assessRules } =
      await import("../../src/server/ai/rules-assessment");
    const { assessFixture } =
      await import("../../src/server/ai/fixture-assessment");
    const record = vi.fn(async ({ decision }) => ({
      assessment: { ...decision, id: "4a8f7b3d-5d9e-4c8a-9c76-8d4a4b5f6e7d" },
    }));
    const result = await assessConversation(
      { id: "8f0d9a52-0a4f-4f37-9df6-3c3c1f3f0b11" },
      {
        runId: "1d5c4e0a-2a6b-4f57-8f43-5a1d1e2c3b4a",
        conversationId: "2e6d5f1b-3b7c-4a68-9a54-6b2e2f3d4c5b",
        sourceVersion: 1,
        operationKey: "3f7e6a2c-4c8d-4b79-8b65-7c3f3a4e5d6c",
      },
      {
        adapter: assessFixture,
        liveAdapter: assessRules,
        store: { getSubject: async () => ({ source, current: null }), record },
      },
    );
    return result;
  }

  it("marks an explicit life-insurance question eligible with rules and cites it", async () => {
    const text =
      "How long should a term life insurance policy last for a family? #lifeinsurance";
    const result = await assess(liveSource(text));
    expect(result).toMatchObject({
      ok: true,
      data: {
        engine: "rules",
        eligibility: "eligible",
        reasonCodes: ["explicit_request"],
        evidence: [{ start: 0, end: text.indexOf("?") + 1 }],
      },
    });
  });

  it.each([
    ["a mention", "What life insurance should I get? Asking @someone.example"],
    ["no question", "Life insurance is on my list this year."],
  ])("keeps a post with %s view-only", async (_case, text) => {
    const result = await assess(liveSource(text));
    expect(result).toMatchObject({
      ok: true,
      data: { eligibility: "view_only" },
    });
  });

  it.each([
    [
      "a vulnerable context",
      "What life insurance can I get? I lost my job last week.",
      "vulnerable_context",
      {},
    ],
    [
      "a link that does not match its post",
      "What does term life insurance cover?",
      "missing_attribution",
      { url: "https://example.com/post" },
    ],
  ] as [string, string, string, Record<string, unknown>][])(
    "excludes a post with %s",
    async (_case, text, reason, overrides) => {
      const result = await assess(liveSource(text, overrides));
      expect(result).toMatchObject({
        ok: true,
        data: { eligibility: "excluded", reasonCodes: [reason] },
      });
    },
  );
});

describe("hashtag-only searches", () => {
  it("sends a hashtag-only query as plain words with the tag filter", async () => {
    const fetch = reply({ posts: [] });
    await blueskyProvider.searchPage(
      {
        ...input(),
        query: searchQuery.parse("#lifeinsurance"),
        cursor: "until:2026-12-01T00:00:00.000Z",
      },
      new AbortController().signal,
    );
    const sent = new URL(String(fetch.mock.calls[0][0])).searchParams;
    expect(sent.get("q")).toBe("lifeinsurance");
    expect(sent.getAll("tag")).toEqual(["lifeinsurance"]);
  });
});

describe("Bluesky post language (D-46)", () => {
  it.each([
    [["pt", "en"], "Seguro de vida? Is life insurance worth it?", "en"],
    [["EN-gb"], "anything", "en-gb"],
    [["es"], "Is life insurance worth it for me?", "es"],
    [
      undefined,
      "A Charlotte County insurance agent is accused of submitting two life insurance policies with forged signatures.",
      "en",
    ],
    [[], "Is life insurance worth it for my family?", "en"],
    [undefined, "El seguro de vida es caro este año", null],
    [undefined, "life insurance?", null],
    [["not a tag"], "Is life insurance worth it for my family?", null],
  ])("reads %j with %j as %j", async (langs, text, expected) => {
    const { postLanguage } = await import("../../src/server/providers/bluesky");
    expect(postLanguage(langs, text)).toBe(expected);
  });
});

describe("local model veto on live posts (D-46)", () => {
  const live = (text: string, provider = "bluesky") => ({
    provider,
    fixtureId: provider === "bluesky" ? uri("3lfictional2a") : "fixture-veto",
    url:
      provider === "bluesky"
        ? `https://bsky.app/profile/${did}/post/3lfictional2a`
        : null,
    text,
    language: "en",
    sourceVersion: 1,
  });

  async function assess(
    source: ReturnType<typeof live>,
    verdict: "request" | "not_request" | "unavailable",
  ) {
    const { assessConversation } =
      await import("../../src/features/assessment/assess-conversation");
    const { assessRules } =
      await import("../../src/server/ai/rules-assessment");
    const { assessFixture } =
      await import("../../src/server/ai/fixture-assessment");
    const liveReview = vi.fn(async () => verdict);
    const result = await assessConversation(
      { id: "8f0d9a52-0a4f-4f37-9df6-3c3c1f3f0b11" },
      {
        runId: "1d5c4e0a-2a6b-4f57-8f43-5a1d1e2c3b4a",
        conversationId: "2e6d5f1b-3b7c-4a68-9a54-6b2e2f3d4c5b",
        sourceVersion: 1,
        operationKey: "3f7e6a2c-4c8d-4b79-8b65-7c3f3a4e5d6c",
      },
      {
        adapter: assessFixture,
        liveAdapter: assessRules,
        liveReview,
        store: {
          getSubject: async () => ({ source, current: null }),
          record: vi.fn(async ({ decision }) => ({
            assessment: {
              ...decision,
              id: "4a8f7b3d-5d9e-4c8a-9c76-8d4a4b5f6e7d",
            },
          })),
        },
      },
    );
    return { result, liveReview };
  }

  const question = "Is life insurance a scam lol";

  it("lets the model veto a rules-eligible post", async () => {
    const { result, liveReview } = await assess(live(question), "not_request");
    expect(liveReview).toHaveBeenCalledWith({
      text: question,
      kind: "question",
      evidence: question,
    });
    expect(result).toMatchObject({
      ok: true,
      data: {
        engine: "rules_model",
        eligibility: "view_only",
        reasonCodes: ["model_declined"],
        evidence: [],
      },
    });
  });

  it("keeps a confirmed post eligible and records the model check", async () => {
    const { result } = await assess(live(question), "request");
    expect(result).toMatchObject({
      ok: true,
      data: { engine: "rules_model", eligibility: "eligible" },
    });
  });

  it("keeps the rules decision when the model is unavailable", async () => {
    const { result } = await assess(live(question), "unavailable");
    expect(result).toMatchObject({
      ok: true,
      data: { engine: "rules", eligibility: "eligible" },
    });
  });

  it("never asks about posts the rules did not pass or synthetic posts", async () => {
    const opinion = await assess(
      live("Life insurance should be cheaper"),
      "request",
    );
    expect(opinion.liveReview).not.toHaveBeenCalled();
    expect(opinion.result).toMatchObject({
      data: { eligibility: "view_only", engine: "rules" },
    });
    const synthetic = await assess(
      live("What does the ‘term’ in term life insurance mean?", "synthetic"),
      "not_request",
    );
    expect(synthetic.liveReview).not.toHaveBeenCalled();
    expect(synthetic.result).toMatchObject({
      data: { eligibility: "eligible", engine: "fixture" },
    });
  });
});
