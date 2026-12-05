import { z } from "zod";
import { uuid } from "../../domain/discovery-input";
import { decodeCursor, pageInput } from "../paging";

export const reviewStates = [
  "pending",
  "approved",
  "rejected",
  "superseded",
] as const;
export const reviewState = z.enum(reviewStates);

const reviewOptions = z.strictObject({
  ...pageInput,
  draft: uuid.optional(),
  state: reviewState.default("pending"),
});

const reviewCursor = z.strictObject({
  id: uuid,
  updatedAt: z.iso.datetime({ offset: true }),
  state: reviewState,
});

export function parseReviewOptions(input: unknown) {
  const parsed = reviewOptions.safeParse(input);
  if (!parsed.success) return null;
  const { cursor, ...options } = parsed.data;
  const after = decodeCursor(cursor, reviewCursor);
  if (after === null || (after && after.state !== options.state)) return null;
  return { ...options, cursor, after };
}

export type ReviewOptions = NonNullable<ReturnType<typeof parseReviewOptions>>;
