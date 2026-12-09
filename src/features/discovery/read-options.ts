import { z } from "zod";
import type { Assessment } from "../../domain/assessment";
import {
  runStatuses,
  type Conversation,
  type Page,
} from "../../domain/discovery";
import { uuid } from "../../domain/discovery-input";
import { decodeCursor, encodeCursor, pageInput } from "../paging";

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
  ...pageInput,
  // Numbered pages for the results list (D-40). A run holds at most 100
  // results, so page and sort happen in memory.
  page: z
    .string()
    .regex(/^[1-9][0-9]?$/)
    .default("1")
    .transform(Number),
  conversation: uuid.optional(),
  filter: resultFilter.default("all"),
  sort: resultSort.default("returned"),
});

const resultCursor = z.strictObject({
  runId: uuid,
  filter: resultFilter,
  sort: resultSort,
  position: z.number().int().min(1).max(100),
  id: uuid,
  postedAt: instant.nullable(),
});

const historyOptions = z.strictObject({
  ...pageInput,
  status: historyStatus.optional(),
});
const historyCursor = z.strictObject({
  id: uuid,
  startedAt: instant,
  status: historyStatus.nullable(),
});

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
const auditOptions = z.strictObject({
  ...pageInput,
  entityId: uuid.optional(),
});
const auditCursor = z.strictObject({
  id: uuid,
  at: instant,
  entityId: uuid.nullable(),
});

export function parseAuditOptions(input: unknown) {
  const parsed = auditOptions.safeParse(input);
  if (!parsed.success) return null;
  const { cursor, ...options } = parsed.data;
  const after = decodeCursor(cursor, auditCursor);
  if (
    after === null ||
    (after && after.entityId !== (options.entityId ?? null))
  )
    return null;
  return { ...options, after };
}

export type AuditOptions = NonNullable<ReturnType<typeof parseAuditOptions>>;
export type Membership = {
  position: number;
  conversation: Conversation;
  assessment: Assessment | null;
};

export function pageResults(
  memberships: Membership[],
  options: ResultOptions,
): Page<Conversation> & { page: number; pageCount: number; total: number } {
  const { after, filter, limit, runId, sort, page: pageNumber } = options;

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

  // A run has at most 100 memberships (20 for synthetic data). Page and sort its current visible sources together.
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
    .sort(compare);
  const total = ordered.length;
  const pageCount = Math.max(1, Math.ceil(total / limit));
  // A cursor continues after its row; otherwise the page number picks the slice.
  const start = after
    ? ordered.findIndex((row) => compare(row, after) > 0)
    : (pageNumber - 1) * limit;
  const remaining = start < 0 ? [] : ordered.slice(start);
  const page = remaining.slice(0, limit);
  const last = page.at(-1);
  return {
    items: page.map((row) => row.conversation),
    nextCursor:
      last && remaining.length > limit
        ? encodeCursor({
            runId,
            filter,
            sort,
            position: last.position,
            postedAt: last.postedAt,
            id: last.id,
          })
        : null,
    page: after ? Math.floor(Math.max(start, 0) / limit) + 1 : pageNumber,
    pageCount,
    total,
  };
}
