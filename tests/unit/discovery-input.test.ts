import { describe, expect, it } from "vitest";
import { discoveryInput } from "../../src/domain/discovery-input";

const input = {
  provider: "synthetic",
  operationKey: "a1405dca-6b0d-400e-bc20-6d3ef6cb9e6f",
};

describe("discovery input", () => {
  it("normalizes a keyword and a hashtag for matching and replay", () => {
    expect(
      discoveryInput.parse({
        ...input,
        query: "  Cafe\u0301   #LifeInsurance  ",
      }).query,
    ).toEqual({
      text: "café #lifeinsurance",
      terms: ["café"],
      tags: ["lifeinsurance"],
    });
  });

  it.each([
    "#",
    "hello @operator",
    "https://example.test",
    "555-123-4567",
    "insurance 555-123-4567",
    "00355 123 456",
    "buy\ninsurance",
    "#real-time",
    "one two three four five six",
    "a".repeat(161),
  ])("rejects unsupported search text (%j)", (query) => {
    expect(discoveryInput.safeParse({ ...input, query }).success).toBe(false);
  });

  it("rejects a submitted owner and validates identifiers", () => {
    for (const fields of [
      { ownerId: input.operationKey },
      { operationKey: "anonymous" },
      { retryOf: "not-a-run" },
    ]) {
      expect(
        discoveryInput.safeParse({ ...input, query: "insurance", ...fields })
          .success,
      ).toBe(false);
    }
  });
});
