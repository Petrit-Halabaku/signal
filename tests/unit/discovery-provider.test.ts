import { describe, expect, it, vi } from "vitest";
import { searchQuery } from "../../src/domain/discovery-input";
import {
  ProviderFailure,
  type SearchProvider,
} from "../../src/domain/provider";
import { collectResults } from "../../src/features/discovery/collect-results";
import { syntheticProvider } from "../../src/server/providers/synthetic";

const query = searchQuery.parse("term #lifeinsurance");
const record = {
  externalId: "fixture-example",
  sourceUrl: null,
  text: "  Cafe\u0301 question  ",
  postedAt: "2026-11-30T13:00:00+01:00",
  language: "EN",
  tags: ["#Question", "question"],
};

describe("discovery provider collection", () => {
  it("matches all keywords and hashtags and collapses overlapping pages", async () => {
    const output = await collectResults(syntheticProvider, query);
    expect(output.records.map((item) => item.externalId)).toEqual([
      "fixture-term-comparison",
      "fixture-term-definition",
      "fixture-term-length",
    ]);
    expect(output).toMatchObject({
      duplicateCount: 1,
      invalidCount: 0,
      errorCode: null,
    });

    const empty = await collectResults(
      syntheticProvider,
      searchQuery.parse("terminator"),
    );
    expect(empty).toEqual({
      records: [],
      duplicateCount: 0,
      invalidCount: 0,
      errorCode: null,
    });
  });

  it("preserves valid normalized records if the next page is throttled", async () => {
    const searchPage = vi
      .fn<SearchProvider["searchPage"]>()
      .mockResolvedValueOnce({
        records: [record, { ...record, sourceUrl: "https://example.test" }],
        nextCursor: "next",
      })
      .mockRejectedValue(new ProviderFailure("PROVIDER_RATE_LIMITED"));
    const result = await collectResults(
      { key: "synthetic", searchPage },
      query,
    );

    expect(result).toMatchObject({
      records: [
        {
          externalId: "fixture-example",
          text: "Café question",
          postedAt: "2026-11-30T12:00:00.000Z",
          tags: ["question"],
          language: "en",
        },
      ],
      invalidCount: 1,
      errorCode: "PROVIDER_RATE_LIMITED",
    });
    expect(searchPage).toHaveBeenCalledTimes(2);
  });

  it("applies the four-second deadline even if a provider ignores abort", async () => {
    vi.useFakeTimers();
    try {
      const signals: AbortSignal[] = [];
      const searchPage: SearchProvider["searchPage"] = (_, signal) => {
        signals.push(signal);
        return new Promise(() => {});
      };
      const result = collectResults({ key: "synthetic", searchPage }, query);
      await vi.advanceTimersByTimeAsync(8_000);
      await expect(result).resolves.toMatchObject({
        records: [],
        errorCode: "PROVIDER_TIMEOUT",
      });
      expect(signals.map((signal) => signal.aborted)).toEqual([true, true]);
    } finally {
      vi.useRealTimers();
    }
  });
});
