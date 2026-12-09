import { describe, expect, it } from "vitest";
import {
  pageResults,
  parseResultOptions,
  type Membership,
} from "../../src/features/discovery/read-options";
import { sources } from "../../src/domain/discovery";

const runId = "1d5c4e0a-2a6b-4f57-8f43-5a1d1e2c3b4a";
const id = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

// 94 fictional memberships, as in a large Bluesky run.
const memberships: Membership[] = Array.from({ length: 94 }, (_, index) => ({
  position: index + 1,
  assessment: null,
  conversation: {
    id: id(index + 1),
    source: { ...sources.synthetic, externalId: `fixture-${index}`, url: null },
    text: "Synthetic test post",
    postedAt: null,
    tags: [],
    version: 1,
    seenVersion: 1,
    eligibility: "unassessed",
    reasonCodes: [],
  },
}));

describe("numbered result pages", () => {
  it("splits a run into pages of the chosen size", () => {
    const first = pageResults(memberships, parseResultOptions(runId, {})!);
    expect(first).toMatchObject({ page: 1, pageCount: 5, total: 94 });
    expect(first.items.map(({ id }) => id)).toEqual(
      memberships.slice(0, 20).map(({ conversation }) => conversation.id),
    );

    const last = pageResults(
      memberships,
      parseResultOptions(runId, { page: "5" })!,
    );
    expect(last.page).toBe(5);
    expect(last.items).toHaveLength(14);
    expect(last.items[0].id).toBe(id(81));
    expect(last.nextCursor).toBeNull();
  });

  it("returns an empty page past the end and rejects a malformed page", () => {
    expect(
      pageResults(memberships, parseResultOptions(runId, { page: "9" })!).items,
    ).toEqual([]);
    expect(parseResultOptions(runId, { page: "0" })).toBeNull();
    expect(parseResultOptions(runId, { page: "abc" })).toBeNull();
  });

  it("still continues from a cursor, which takes precedence over the page", () => {
    const first = pageResults(memberships, parseResultOptions(runId, {})!);
    const next = pageResults(
      memberships,
      parseResultOptions(runId, { cursor: first.nextCursor! })!,
    );
    expect(next.page).toBe(2);
    expect(next.items[0].id).toBe(id(21));
  });
});
