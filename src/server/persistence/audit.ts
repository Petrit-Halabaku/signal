import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { AuditOptions } from "../../features/discovery/read-options";
import { encodeCursor } from "../../features/paging";
import type { Database } from "./database.types";

export async function listAudit(
  client: SupabaseClient<Database>,
  ownerId: string,
  { after, entityId, limit }: AuditOptions,
) {
  let query = client
    .from("audit_events")
    .select(
      "id, request_id, action, entity_kind, entity_id, from_state, to_state, reason_code, created_at",
    )
    .eq("owner_id", ownerId);
  if (entityId)
    query = query.or(
      `entity_id.eq.${entityId},draft_id.eq.${entityId},parent_draft_id.eq.${entityId}`,
    );
  if (after)
    query = query.or(
      `created_at.lt.${after.at},and(created_at.eq.${after.at},id.lt.${after.id})`,
    );
  const { data, error } = await query
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(limit + 1);
  if (error) throw new Error("Could not read audit history");

  const page = data.slice(0, limit);
  const last = page.at(-1);
  return {
    items: page.map((row) => ({
      id: row.id,
      requestId: row.request_id,
      action: row.action,
      entityKind: row.entity_kind,
      entityId: row.entity_id,
      previousState: row.from_state,
      nextState: row.to_state,
      reason: row.reason_code,
      at: row.created_at,
    })),
    nextCursor:
      last && data.length > limit
        ? encodeCursor({
            id: last.id,
            at: last.created_at,
            entityId: entityId ?? null,
          })
        : null,
  };
}
