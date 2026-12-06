import {
  fixtureDraftIdentity,
  fixtureDraftReply,
  type DraftAdapter,
} from "../../domain/draft";

export const draftFixture: DraftAdapter = {
  identity: fixtureDraftIdentity,
  propose({ evidenceQuotes }, signal) {
    signal.throwIfAborted();
    for (const quote of evidenceQuotes) {
      const text = fixtureDraftReply(quote);
      if (text)
        return {
          status: "draft",
          text,
          evidenceQuotes: [quote],
          abstainReason: null,
        };
    }
    return {
      status: "abstain",
      text: null,
      evidenceQuotes: [],
      abstainReason: "insufficient_context",
    };
  },
};
