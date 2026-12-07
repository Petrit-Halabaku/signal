import type { Draft, ReviewDecision } from "../../domain/draft";

export const stateLabels: Record<Draft["state"], string> = {
  pending: "Pending",
  approved: "Approved",
  rejected: "Rejected",
  superseded: "Superseded",
  withdrawn: "Withdrawn",
};

// Each revision is labeled by the engine stored with it, never by the
// current configuration, so fixture and local model history stay distinct.
export function provenanceLabel({
  origin,
  engine,
}: Pick<Draft, "origin" | "engine">) {
  if (origin === "operator_edit") return "Operator edit · Synthetic Data";
  const regenerated = origin === "regenerated";
  if (engine === "fixture")
    return regenerated ? "Regenerated fixture draft" : "Fixture draft";
  if (engine === "model")
    return regenerated ? "Regenerated local model draft" : "Local model draft";
  return "Generated draft · Provenance unavailable";
}

export const reasonLabels: Record<
  NonNullable<ReviewDecision["reason"]>,
  string
> = {
  inaccurate: "Inaccurate",
  unsafe: "Unsafe",
  irrelevant: "Irrelevant",
  other: "Other",
};
