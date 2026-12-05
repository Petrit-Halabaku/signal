import { z } from "zod";
import { uuid } from "../../domain/discovery-input";
import { decodeCursor, pageInput } from "../paging";

const reviewOptions = z.strictObject({
  ...pageInput,
  draft: uuid.optional(),
  state: z.literal("pending").default("pending"),
});

const reviewCursor = z.strictObject({
  id: uuid,
  updatedAt: z.iso.datetime({ offset: true }),
  state: z.literal("pending"),
});

export function parseReviewOptions(input: unknown) {
  const parsed = reviewOptions.safeParse(input);
  if (!parsed.success) return null;
  const { cursor, ...options } = parsed.data;
  const after = decodeCursor(cursor, reviewCursor);
  return after === null ? null : { ...options, cursor, after };
}

export type ReviewOptions = NonNullable<ReturnType<typeof parseReviewOptions>>;
