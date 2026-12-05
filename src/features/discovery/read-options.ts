import { z } from "zod";
import type { Assessment } from "../../domain/assessment";
import {
  runStatuses,
  type Conversation,
  type Page,
} from "../../domain/discovery";
import { uuid } from "../../domain/discovery-input";

const limits = {
  cursor: z
    .string()
    .max(512)
    .regex(/^[a-zA-Z0-9_-]+$/)
    .optional(),
  limit: z
    .string()
    .regex(/^(?:[1-9]|[1-4][0-9]|50)$/)
    .default("20")
    .transform(Number),
};

const resultFilter = z.enum([
  "all",
  "unassessed",
  "eligible",
  "view_only",
  "excluded",
]);
const resultSort = z.enum(["returned", "newest"]);
const instant = z.iso.datetime({ offset: true });
const historyStatus = z.enum(runStatuses);

const resultOptions = z.strictObject({
  ...limits,
  conversation: uuid.optional(),
  filter: resultFilter.default("all"),
  sort: resultSort.default("returned"),
});

const resultCursor = z.strictObject({
  runId: uuid,
  filter: resultFilter,
  sort: resultSort,
  position: z.number().int().min(1).max(20),
  id: uuid,
  postedAt: instant.nullable(),
});

const historyOptions = z.strictObject({
  ...limits,
  status: historyStatus.optional(),
});
const historyCursor = z.strictObject({
  id: uuid,
  startedAt: instant,
  status: historyStatus.nullable(),
});

export function encodeCursor(value: object) {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

function decodeCursor<T>(value: string | undefined, schema: z.ZodType<T>) {
  if (!value) return undefined;
  try {
    const decoded: unknown = JSON.parse(
      Buffer.from(value, "base64url").toString("utf8"),
    );
    const parsed = schema.safeParse(decoded);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function parseResultOptions(runId: string, input: unknown) {
  const parsed = resultOptions.safeParse(input);
  if (!parsed.success) return null;
  const { cursor, ...options } = parsed.data;
  const after = decodeCursor(cursor, resultCursor);
  if (
    after === null ||
    (after &&
      (after.runId !== runId ||
        after.sort !== options.sort ||
        after.filter !== options.filter))
  ) {
    return null;
  }
  return { ...options, runId, after };
}

export function parseHistoryOptions(input: unknown) {
  const parsed = historyOptions.safeParse(input);
  if (!parsed.success) return null;
  const { cursor, ...options } = parsed.data;
  const after = decodeCursor(cursor, historyCursor);
  if (after === null || (after && after.status !== (options.status ?? null)))
    return null;
  return { ...options, after };
}

export type ResultOptions = NonNullable<ReturnType<typeof parseResultOptions>>;
export type HistoryOptions = NonNullable<
  ReturnType<typeof parseHistoryOptions>
>;
export type Membership = {
  position: number;
  conversation: Conversation;
  assessment: Assessment | null;
};

export function pageResults(
  memberships: Membership[],
  options: ResultOptions,
): Page<Conversation> {
  const { after, filter, limit, runId, sort } = options;

  function compare(
    a: { position: number; postedAt: string | null; id: string },
    b: typeof a,
  ) {
    if (sort === "returned") return a.position - b.position;
    if (a.postedAt === null && b.postedAt !== null) return 1;
    if (a.postedAt !== null && b.postedAt === null) return -1;
    const chronological =
      a.postedAt && b.postedAt
        ? Date.parse(b.postedAt) - Date.parse(a.postedAt)
        : 0;
    return chronological || b.id.localeCompare(a.id);
  }

  // A run has at most twenty memberships. Page and sort its current visible sources together.
  const ordered = memberships
    .filter(
      ({ conversation }) =>
        filter === "all" || filter === conversation.eligibility,
    )
    .map(({ position, conversation }) => ({
      position,
      postedAt: conversation.postedAt,
      id: conversation.id,
      conversation,
    }))
    .sort(compare)
    .filter((row) => !after || compare(row, after) > 0);
  const page = ordered.slice(0, limit);
  const last = page.at(-1);
  return {
    items: page.map((row) => row.conversation),
    nextCursor:
      last && ordered.length > limit
        ? encodeCursor({
            runId,
            filter,
            sort,
            position: last.position,
            postedAt: last.postedAt,
            id: last.id,
          })
        : null,
  };
}
