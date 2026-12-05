import type { Draft, ReviewDecision } from "../../domain/draft";

export const stateLabels: Record<Draft["state"], string> = {
  pending: "Pending",
  approved: "Approved",
  rejected: "Rejected",
  superseded: "Superseded",
  withdrawn: "Withdrawn",
};

export const originLabels: Record<Draft["origin"], string> = {
  generated: "Fixture draft",
  regenerated: "Regenerated fixture draft",
  operator_edit: "Operator edit · Synthetic Data",
};

export const reasonLabels: Record<
  NonNullable<ReviewDecision["reason"]>,
  string
> = {
  inaccurate: "Inaccurate",
  unsafe: "Unsafe",
  irrelevant: "Irrelevant",
  other: "Other",
};
